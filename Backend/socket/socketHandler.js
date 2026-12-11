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

const speakerChannel = (sessionCode) => `${sessionCode}:speaker`;

const createRoom = () => ({
  audience: new Set(), // socket ids of connected audience members
  votes: new Map(), // socket id -> "positive" | "negative"
  positive: 0,
  negative: 0,
  feedback: new Map(), // voter key -> { rating, issues }
  meta: null, // { status, startedAt, gracePeriod, speaker } once loaded
  lastActivity: Date.now(),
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
  const isLive = room.meta && room.meta.status === "active";
  const socketsLeft = io.sockets.adapter.rooms.get(sessionCode);
  if (!isLive && (!socketsLeft || socketsLeft.size === 0)) {
    rooms.delete(sessionCode);
  }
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
      } else {
        room.audience.add(socket.id);
      }

      io.to(sessionCode).emit("update-stats", publicStats(room));
      reply({ ok: true, role, votingOpen: votingOpen(room) });
    });

    socket.on("submit-vote", (payload) => {
      const { sessionCode, voteType } = payload || {};
      if (!sessionCode || socket.data.sessionCode !== sessionCode) return;
      if (socket.data.role !== "audience") return;
      if (!VOTE_TYPES.includes(voteType)) return;

      const room = rooms.get(sessionCode);
      if (!room) return;
      room.lastActivity = Date.now();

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

      io.to(sessionCode).emit("update-stats", publicStats(room));
    });

    // Optional detail behind a vote: a 1-5 rating or a list of issues.
    socket.on("submit-feedback", (payload) => {
      const { sessionCode, feedbackType, details } = payload || {};
      if (!sessionCode || socket.data.sessionCode !== sessionCode) return;
      if (socket.data.role !== "audience") return;
      if (!details || typeof details !== "object") return;

      const room = rooms.get(sessionCode);
      if (!room || !votingOpen(room)) return;
      room.lastActivity = Date.now();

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

    socket.on("disconnect", () => {
      leaveRoom(io, socket);
    });
  });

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
  }
  if (!io) return;
  io.to(session.sessionCode).emit("session-started", {
    startedAt: session.startedAt,
    gracePeriod: session.gracePeriod,
  });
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
