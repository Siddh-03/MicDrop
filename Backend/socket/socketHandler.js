const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Session = require("../models/session");

// Live, in-memory state for every session that currently has people in it.
// sessionCode -> room
const rooms = new Map();

const VOTE_TYPES = ["positive", "negative"];
const MAX_ISSUES_PER_VOTER = 5;
const MAX_ISSUE_LENGTH = 60;
const ROOM_IDLE_MS = 6 * 60 * 60 * 1000;

// Below this share of "Engaged" votes the speaker is alerted.
const ALERT_THRESHOLD = 40;

// Engagement timeline: one sample every SAMPLE_INTERVAL_MS while live. Long
// sessions are thinned out so a room never holds more than MAX_SAMPLES points.
const SAMPLE_INTERVAL_MS = 10 * 1000;
const MAX_SAMPLES = 720;

// Reactions the audience can send.
const REACTION_KEYS = ["clap", "fire", "laugh", "mind", "heart"];
const REACTION_COOLDOWN_MS = 700;

// Audience questions.
const MIN_QUESTION_LENGTH = 3;
const MAX_QUESTION_LENGTH = 200;
const MAX_QUESTIONS_PER_VOTER = 5;
const MAX_QUESTIONS_PER_ROOM = 200;
const QUESTION_COOLDOWN_MS = 8 * 1000;

// Pulse check: the speaker asks the room to vote again from scratch.
const PULSE_COOLDOWN_MS = 20 * 1000;

const speakerChannel = (sessionCode) => `${sessionCode}:speaker`;

const createRoom = () => ({
  audience: new Set(), // socket ids of connected audience members
  votes: new Map(), // socket id -> "positive" | "negative"
  positive: 0,
  negative: 0,
  feedback: new Map(), // voter key -> { rating, issues }
  meta: null, // { status, startedAt, gracePeriod, speaker } once loaded
  lastActivity: Date.now(),

  // Collected for the report
  createdAt: Date.now(),
  peakAudience: 0,
  everVoted: new Set(), // voter keys that voted at least once
  timeline: [], // { t, audience, positive, negative }
  sampleStride: 1,
  sampleTick: 0,
  reactions: {}, // key -> count
  pulseChecks: [], // seconds since start
  lastPulseAt: 0,

  // Q&A
  questions: new Map(), // id -> { id, text, voters:Set, answered, askedBy, askedAt }
  nextQuestionId: 1,
});

const getRoom = (sessionCode) => {
  let room = rooms.get(sessionCode);
  if (!room) {
    room = createRoom();
    rooms.set(sessionCode, room);
  }
  room.lastActivity = Date.now();
  return room;
};

// Only the aggregate numbers ever leave the server.
const publicStats = (room) => ({
  audience: room.audience.size,
  positive: room.positive,
  negative: room.negative,
});

const engagementOf = (positive, negative) => {
  const total = positive + negative;
  return total > 0 ? Math.round((positive / total) * 100) : null;
};

const feedbackSummary = (room) => {
  const ratings = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const issues = {};
  let ratingCount = 0;
  let ratingTotal = 0;

  for (const entry of room.feedback.values()) {
    if (entry.rating) {
      ratings[entry.rating] += 1;
      ratingCount += 1;
      ratingTotal += entry.rating;
    }
    for (const issue of entry.issues) {
      issues[issue] = (issues[issue] || 0) + 1;
    }
  }

  return {
    ratings,
    ratingCount,
    averageRating: ratingCount
      ? Math.round((ratingTotal / ratingCount) * 10) / 10
      : null,
    issues,
  };
};

// Seconds since the session went live (or since the room was created when
// the start time is unknown).
const secondsIn = (room) => {
  const origin = (room.meta && room.meta.startedAt) || room.createdAt;
  return Math.max(0, Math.round((Date.now() - origin) / 1000));
};

const pushSample = (room) => {
  const point = { t: secondsIn(room), ...publicStats(room) };
  room.timeline.push(point);

  // Too many points: keep every second one and sample half as often.
  if (room.timeline.length > MAX_SAMPLES) {
    room.timeline = room.timeline.filter((_, index) => index % 2 === 0);
    room.sampleStride *= 2;
  }
  return point;
};

// Questions as the room sees them: open ones first by votes, no author info.
const publicQuestions = (room) =>
  [...room.questions.values()]
    .map((q) => ({
      id: q.id,
      text: q.text,
      votes: q.voters.size,
      answered: q.answered,
    }))
    .sort(
      (a, b) =>
        Number(a.answered) - Number(b.answered) || b.votes - a.votes || a.id - b.id
    );

const myQuestionState = (room, voterKey) => {
  const upvoted = [];
  const asked = [];
  for (const q of room.questions.values()) {
    if (q.voters.has(voterKey)) upvoted.push(q.id);
    if (q.askedBy === voterKey) asked.push(q.id);
  }
  return { upvoted, asked };
};

const toMeta = (session) => ({
  status: session.status,
  startedAt: session.startedAt ? new Date(session.startedAt).getTime() : null,
  gracePeriod: Number(session.gracePeriod) || 0,
  speaker: session.speaker ? String(session.speaker) : null,
});

// Returns false only when the database is reachable and has no such session.
const loadMeta = async (room, sessionCode) => {
  if (room.meta || mongoose.connection.readyState !== 1) return true;
  try {
    const session = await Session.findOne({ sessionCode })
      .select("status startedAt gracePeriod speaker")
      .lean();
    if (!session) return false;
    room.meta = toMeta(session);
  } catch (error) {
    console.error("Could not load session for socket room:", error.message);
  }
  return true;
};

const isLive = (room) => !room.meta || room.meta.status === "active";

// Votes only count while the session is live and the grace period is over.
// If the session could not be looked up we fall back to accepting votes.
const votingOpen = (room) => {
  const { meta } = room;
  if (!meta) return true;
  if (meta.status !== "active") return false;
  if (!meta.startedAt) return true;
  return Date.now() >= meta.startedAt + meta.gracePeriod * 60 * 1000;
};

const getUserIdFromSocket = (socket) => {
  const header = socket.handshake.headers.cookie;
  if (!header || !process.env.JWT_SECRET) return null;
  const tokenCookie = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("token="));
  if (!tokenCookie) return null;
  try {
    const token = decodeURIComponent(tokenCookie.slice("token=".length));
    return String(jwt.verify(token, process.env.JWT_SECRET).id);
  } catch (error) {
    return null;
  }
};

const removeVote = (room, socketId) => {
  const previous = room.votes.get(socketId);
  if (!previous) return;
  if (previous === "positive") room.positive = Math.max(0, room.positive - 1);
  if (previous === "negative") room.negative = Math.max(0, room.negative - 1);
  room.votes.delete(socketId);
};

const leaveRoom = (io, socket) => {
  const { sessionCode } = socket.data;
  if (!sessionCode) return;
  socket.data.sessionCode = null;

  const room = rooms.get(sessionCode);
  if (!room) return;

  if (socket.data.role === "audience") {
    room.audience.delete(socket.id);
    removeVote(room, socket.id);
    io.to(sessionCode).emit("update-stats", publicStats(room));
  }

  // Keep the numbers of a live session even if everyone drops for a moment.
  const live = room.meta && room.meta.status === "active";
  const socketsLeft = io.sockets.adapter.rooms.get(sessionCode);
  if (!live && (!socketsLeft || socketsLeft.size === 0)) {
    rooms.delete(sessionCode);
  }
};

// Resolves the room for an event sent by a socket that has joined it.
const roomFor = (socket, sessionCode) => {
  if (!sessionCode || socket.data.sessionCode !== sessionCode) return null;
  const room = rooms.get(sessionCode);
  if (room) room.lastActivity = Date.now();
  return room || null;
};

const initializeSocket = (io) => {
  io.on("connection", (socket) => {
    // join-session(sessionCode, { role?: "speaker", voterId?: string })
    socket.on("join-session", async (rawCode, options, ack) => {
      const reply =
        typeof ack === "function"
          ? ack
          : typeof options === "function"
          ? options
          : () => {};
      const sessionCode = typeof rawCode === "string" ? rawCode.trim() : "";
      if (!sessionCode || sessionCode.length > 12) {
        return reply({ ok: false, message: "Invalid session code." });
      }
      if (socket.data.sessionCode === sessionCode) {
        return reply({ ok: true, role: socket.data.role }); // already joined
      }
      if (socket.data.sessionCode) {
        socket.leave(socket.data.sessionCode);
        socket.leave(speakerChannel(socket.data.sessionCode));
        leaveRoom(io, socket);
      }

      const opts = options && typeof options === "object" ? options : {};
      const room = getRoom(sessionCode);
      const exists = await loadMeta(room, sessionCode);
      if (socket.disconnected) return;
      if (!exists) {
        const socketsLeft = io.sockets.adapter.rooms.get(sessionCode);
        if (!socketsLeft || socketsLeft.size === 0) rooms.delete(sessionCode);
        return reply({ ok: false, message: "Session not found." });
      }

      // The speaker is identified by the same auth cookie the REST API uses
      // and must own the session. Everybody else is an audience member.
      let role = "audience";
      if (opts.role === "speaker") {
        const userId = getUserIdFromSocket(socket);
        if (userId && room.meta && room.meta.speaker === userId) {
          role = "speaker";
        }
      }

      socket.data.sessionCode = sessionCode;
      socket.data.role = role;
      socket.data.voterKey =
        typeof opts.voterId === "string" &&
        opts.voterId.length > 0 &&
        opts.voterId.length <= 64
          ? opts.voterId
          : socket.id;

      socket.join(sessionCode);
      if (role === "speaker") {
        socket.join(speakerChannel(sessionCode));
        socket.emit("feedback-summary", feedbackSummary(room));
        socket.emit("session-timeline", {
          timeline: room.timeline,
          pulseChecks: room.pulseChecks,
        });
        socket.emit("reaction-totals", room.reactions);
      } else {
        room.audience.add(socket.id);
        room.peakAudience = Math.max(room.peakAudience, room.audience.size);
        socket.emit(
          "my-questions",
          myQuestionState(room, socket.data.voterKey)
        );
      }
      socket.emit("questions-update", publicQuestions(room));

      io.to(sessionCode).emit("update-stats", publicStats(room));
      reply({ ok: true, role, votingOpen: votingOpen(room) });
    });

    socket.on("submit-vote", (payload) => {
      const { sessionCode, voteType } = payload || {};
      const room = roomFor(socket, sessionCode);
      if (!room || socket.data.role !== "audience") return;
      if (!VOTE_TYPES.includes(voteType)) return;

      if (!votingOpen(room)) {
        socket.emit("vote-rejected", { reason: "voting-closed" });
        return;
      }

      const previousVote = room.votes.get(socket.id);
      if (previousVote === voteType) return;

      removeVote(room, socket.id);
      room.votes.set(socket.id, voteType);
      if (voteType === "positive") room.positive += 1;
      if (voteType === "negative") room.negative += 1;
      room.everVoted.add(socket.data.voterKey || socket.id);

      io.to(sessionCode).emit("update-stats", publicStats(room));
    });

    // Optional detail behind a vote: a 1-5 rating or a list of issues.
    socket.on("submit-feedback", (payload) => {
      const { sessionCode, feedbackType, details } = payload || {};
      const room = roomFor(socket, sessionCode);
      if (!room || socket.data.role !== "audience") return;
      if (!details || typeof details !== "object") return;
      if (!votingOpen(room)) return;

      const key = socket.data.voterKey || socket.id;
      const entry = room.feedback.get(key) || { rating: null, issues: [] };

      if (feedbackType === "positive") {
        const rating = Math.round(Number(details.rating));
        if (!(rating >= 1 && rating <= 5)) return;
        entry.rating = rating;
      } else if (feedbackType === "negative") {
        if (!Array.isArray(details.issues)) return;
        entry.issues = [
          ...new Set(
            details.issues
              .filter((issue) => typeof issue === "string")
              .map((issue) => issue.trim().slice(0, MAX_ISSUE_LENGTH))
              .filter(Boolean)
          ),
        ].slice(0, MAX_ISSUES_PER_VOTER);
      } else {
        return;
      }

      room.feedback.set(key, entry);
      io.to(speakerChannel(sessionCode)).emit(
        "feedback-summary",
        feedbackSummary(room)
      );
    });

    // ---------- Reactions ----------
    socket.on("send-reaction", (payload) => {
      const { sessionCode, reaction } = payload || {};
      const room = roomFor(socket, sessionCode);
      if (!room || socket.data.role !== "audience" || !isLive(room)) return;
      if (!REACTION_KEYS.includes(reaction)) return;

      const now = Date.now();
      if (now - (socket.data.lastReactionAt || 0) < REACTION_COOLDOWN_MS) return;
      socket.data.lastReactionAt = now;

      room.reactions[reaction] = (room.reactions[reaction] || 0) + 1;
      io.to(speakerChannel(sessionCode)).emit("reaction", {
        reaction,
        totals: room.reactions,
      });
    });

    // ---------- Q&A ----------
    socket.on("ask-question", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const { sessionCode, text } = payload || {};
      const room = roomFor(socket, sessionCode);
      if (!room || socket.data.role !== "audience") {
        return reply({ ok: false, message: "You are not in this session." });
      }
      if (!isLive(room)) {
        return reply({
          ok: false,
          message: "Questions open when the session is live.",
        });
      }

      const clean =
        typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
      if (clean.length < MIN_QUESTION_LENGTH) {
        return reply({ ok: false, message: "That question is too short." });
      }
      if (clean.length > MAX_QUESTION_LENGTH) {
        return reply({
          ok: false,
          message: `Keep it under ${MAX_QUESTION_LENGTH} characters.`,
        });
      }

      const voterKey = socket.data.voterKey || socket.id;
      const now = Date.now();
      if (now - (socket.data.lastQuestionAt || 0) < QUESTION_COOLDOWN_MS) {
        return reply({
          ok: false,
          message: "Give it a few seconds before asking again.",
        });
      }
      const mine = [...room.questions.values()].filter(
        (q) => q.askedBy === voterKey
      ).length;
      if (mine >= MAX_QUESTIONS_PER_VOTER) {
        return reply({
          ok: false,
          message: `You can ask up to ${MAX_QUESTIONS_PER_VOTER} questions per session.`,
        });
      }
      if (room.questions.size >= MAX_QUESTIONS_PER_ROOM) {
        return reply({ ok: false, message: "The question list is full." });
      }

      socket.data.lastQuestionAt = now;
      const id = room.nextQuestionId++;
      room.questions.set(id, {
        id,
        text: clean,
        // Asking counts as the first upvote.
        voters: new Set([voterKey]),
        answered: false,
        askedBy: voterKey,
        askedAt: secondsIn(room),
      });

      io.to(sessionCode).emit("questions-update", publicQuestions(room));
      reply({ ok: true, id });
    });

    // Toggles this voter's upvote on a question.
    socket.on("upvote-question", (payload) => {
      const { sessionCode, questionId } = payload || {};
      const room = roomFor(socket, sessionCode);
      if (!room || socket.data.role !== "audience") return;

      const question = room.questions.get(Number(questionId));
      if (!question || question.answered) return;

      const voterKey = socket.data.voterKey || socket.id;
      if (question.voters.has(voterKey)) question.voters.delete(voterKey);
      else question.voters.add(voterKey);

      io.to(sessionCode).emit("questions-update", publicQuestions(room));
    });

    // Speaker only: mark a question answered / open again, or remove it.
    socket.on("update-question", (payload) => {
      const { sessionCode, questionId, action } = payload || {};
      const room = roomFor(socket, sessionCode);
      if (!room || socket.data.role !== "speaker") return;

      const id = Number(questionId);
      const question = room.questions.get(id);
      if (!question) return;

      if (action === "answered") question.answered = true;
      else if (action === "reopen") question.answered = false;
      else if (action === "dismiss") room.questions.delete(id);
      else return;

      io.to(sessionCode).emit("questions-update", publicQuestions(room));
    });

    // ---------- Pulse check ----------
    // Speaker only: wipe the current votes and ask everyone to vote again, so
    // the gauge shows how the room feels now rather than ten minutes ago.
    socket.on("pulse-check", (payload, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const { sessionCode } = payload || {};
      const room = roomFor(socket, sessionCode);
      if (!room || socket.data.role !== "speaker") {
        return reply({ ok: false, message: "Only the speaker can do that." });
      }
      if (!votingOpen(room)) {
        return reply({ ok: false, message: "Voting is not open yet." });
      }
      const now = Date.now();
      const wait = PULSE_COOLDOWN_MS - (now - room.lastPulseAt);
      if (wait > 0) {
        return reply({
          ok: false,
          message: `Give the room ${Math.ceil(wait / 1000)}s to answer the last one.`,
        });
      }

      // Record where the room stood right before the reset.
      const before = pushSample(room);
      room.lastPulseAt = now;
      room.pulseChecks.push(before.t);
      room.votes.clear();
      room.positive = 0;
      room.negative = 0;

      io.to(sessionCode).emit("votes-reset");
      io.to(sessionCode).emit("update-stats", publicStats(room));
      io.to(speakerChannel(sessionCode)).emit("session-timeline", {
        timeline: room.timeline,
        pulseChecks: room.pulseChecks,
      });
      reply({ ok: true });
    });

    socket.on("disconnect", () => {
      leaveRoom(io, socket);
    });
  });

  // Sample every live room for the engagement timeline.
  const sampler = setInterval(() => {
    for (const [sessionCode, room] of rooms) {
      if (!room.meta || room.meta.status !== "active") continue;
      room.sampleTick += 1;
      if (room.sampleTick % room.sampleStride !== 0) continue;
      const point = pushSample(room);
      io.to(speakerChannel(sessionCode)).emit("timeline-point", point);
    }
  }, SAMPLE_INTERVAL_MS);
  sampler.unref();

  // Drop rooms nobody has touched for a long time (abandoned sessions).
  const sweep = setInterval(() => {
    const cutoff = Date.now() - ROOM_IDLE_MS;
    for (const [sessionCode, room] of rooms) {
      const socketsLeft = io.sockets.adapter.rooms.get(sessionCode);
      if (room.lastActivity < cutoff && (!socketsLeft || !socketsLeft.size)) {
        rooms.delete(sessionCode);
      }
    }
  }, 30 * 60 * 1000);
  sweep.unref();
};

// Called by the REST controllers so everyone in the room hears about it.
const notifySessionStarted = (io, session) => {
  const room = rooms.get(session.sessionCode);
  if (room) {
    room.meta = toMeta(session);
    room.lastActivity = Date.now();
    // Anything gathered while people were waiting does not belong to the talk.
    room.timeline = [];
    room.pulseChecks = [];
    room.peakAudience = room.audience.size;
    room.sampleStride = 1;
    room.sampleTick = 0;
    pushSample(room);
  }
  if (!io) return;
  io.to(session.sessionCode).emit("session-started", {
    startedAt: session.startedAt,
    gracePeriod: session.gracePeriod,
  });
};

// Everything worth keeping from a live room, in the shape the Session model
// stores it. Returns null when nobody ever connected.
const buildReport = (sessionCode) => {
  const room = rooms.get(sessionCode);
  if (!room) return null;

  pushSample(room); // closing sample

  const scored = room.timeline
    .map((point) => engagementOf(point.positive, point.negative))
    .filter((value) => value !== null);

  // Count how many separate times engagement dropped below the alert line.
  let alertCount = 0;
  let wasLow = false;
  for (const value of scored) {
    const low = value < ALERT_THRESHOLD;
    if (low && !wasLow) alertCount += 1;
    wasLow = low;
  }

  const feedback = feedbackSummary(room);

  return {
    summary: {
      peakAudience: room.peakAudience,
      totalVoters: room.everVoted.size,
      finalPositive: room.positive,
      finalNegative: room.negative,
      finalEngagement: engagementOf(room.positive, room.negative),
      averageEngagement: scored.length
        ? Math.round(scored.reduce((sum, v) => sum + v, 0) / scored.length)
        : null,
      lowestEngagement: scored.length ? Math.min(...scored) : null,
      alertCount,
      ratings: feedback.ratings,
      ratingCount: feedback.ratingCount,
      averageRating: feedback.averageRating,
      issues: Object.entries(feedback.issues)
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count),
      reactions: { ...room.reactions },
      pulseChecks: [...room.pulseChecks],
      timeline: room.timeline,
    },
    questions: [...room.questions.values()]
      .map((q) => ({
        text: q.text,
        votes: q.voters.size,
        answered: q.answered,
        askedAt: q.askedAt,
      }))
      .sort((a, b) => b.votes - a.votes),
  };
};

const notifySessionEnded = (io, sessionCode) => {
  rooms.delete(sessionCode);
  if (!io) return;
  io.to(sessionCode).emit("session-ended");
};

const notifySessionUpdated = (session) => {
  const room = rooms.get(session.sessionCode);
  if (room) room.meta = toMeta(session);
};

module.exports = initializeSocket;
module.exports.notifySessionStarted = notifySessionStarted;
module.exports.notifySessionEnded = notifySessionEnded;
module.exports.notifySessionUpdated = notifySessionUpdated;
module.exports.buildReport = buildReport;
