const mongoose = require("mongoose");
const Session = require("../models/session");
const {
  notifySessionStarted,
  notifySessionEnded,
  notifySessionUpdated,
  buildReport,
} = require("../socket/socketHandler");

const MAX_TITLE_LENGTH = 120;
const MAX_GRACE_PERIOD = 120;
const CODE_ATTEMPTS = 6;

const generateSessionCode = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

// Validates the fields shared by create and update.
// Returns { error } or { values }.
const parseSessionFields = ({ title, scheduledFor, gracePeriod } = {}) => {
  const cleanTitle = typeof title === "string" ? title.trim() : "";
  if (!cleanTitle) return { error: "Session title is required." };
  if (cleanTitle.length > MAX_TITLE_LENGTH) {
    return {
      error: `Session title must be ${MAX_TITLE_LENGTH} characters or fewer.`,
    };
  }

  const date = new Date(scheduledFor);
  if (!scheduledFor || Number.isNaN(date.getTime())) {
    return { error: "A valid date and time is required." };
  }

  const grace = Number(gracePeriod);
  if (
    gracePeriod === undefined ||
    gracePeriod === null ||
    gracePeriod === "" ||
    !Number.isFinite(grace) ||
    grace < 0 ||
    grace > MAX_GRACE_PERIOD
  ) {
    return {
      error: `Grace period must be between 0 and ${MAX_GRACE_PERIOD} minutes.`,
    };
  }

  return {
    values: { title: cleanTitle, scheduledFor: date, gracePeriod: grace },
  };
};

// @desc    Create a new session
// @route   POST /api/sessions
exports.createSession = async (req, res) => {
  try {
    const { error, values } = parseSessionFields(req.body);
    if (error) return res.status(400).json({ message: error });

    // Codes are random, so retry on the rare collision with an existing one.
    for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
      try {
        const newSession = await Session.create({
          ...values,
          sessionCode: generateSessionCode(),
          speaker: req.user.id,
          status: "upcoming",
        });
        return res.status(201).json(newSession);
      } catch (err) {
        if (err?.code !== 11000) throw err;
      }
    }
    res
      .status(503)
      .json({ message: "Could not generate a session code. Please retry." });
  } catch (error) {
    console.error("Create session failed:", error);
    res.status(500).json({ message: "Server error creating session." });
  }
};

// @desc    Get all sessions for authenticated speaker
// @route   GET /api/sessions
exports.getSpeakerSessions = async (req, res) => {
  try {
    // The list only needs the headline numbers of each report, not the
    // full timeline or the questions.
    const sessions = await Session.find({ speaker: req.user.id })
      .select("-summary.timeline -questions")
      .sort({ scheduledFor: -1 });
    res.status(200).json(sessions);
  } catch (error) {
    res.status(500).json({ message: "Server error fetching sessions." });
  }
};

// @desc    Get specific session by session code
// @route   GET /api/sessions/:sessionCode
exports.getSessionByCode = async (req, res) => {
  try {
    const session = await Session.findOne({
      sessionCode: req.params.sessionCode,
    });
    if (!session)
      return res.status(404).json({ message: "Session not found." });
    if (session.speaker.toString() !== req.user.id)
      return res.status(403).json({ message: "Not authorized." });
    res.status(200).json(session);
  } catch (error) {
    res.status(500).json({ message: "Server error fetching session." });
  }
};

// @desc    Start a session
// @route   PATCH /api/sessions/:sessionCode/start
exports.startSession = async (req, res) => {
  try {
    const session = await Session.findOne({
      sessionCode: req.params.sessionCode,
    });
    if (!session)
      return res.status(404).json({ message: "Session not found." });
    if (session.speaker.toString() !== req.user.id)
      return res.status(403).json({ message: "Not authorized." });
    if (session.status !== "upcoming")
      return res
        .status(400)
        .json({ message: "Session already started or completed." });

    session.status = "active";
    session.startedAt = new Date();
    await session.save();

    notifySessionStarted(req.app.get("io"), session);
    res.status(200).json({ message: "Session started.", session });
  } catch (error) {
    console.error("Start session failed:", error);
    res.status(500).json({ message: "Server error starting session." });
  }
};

// @desc    End a session
// @route   PATCH /api/sessions/:sessionCode/end
exports.endSession = async (req, res) => {
  try {
    const session = await Session.findOne({
      sessionCode: req.params.sessionCode,
    });
    if (!session)
      return res.status(404).json({ message: "Session not found." });
    if (session.speaker.toString() !== req.user.id)
      return res.status(403).json({ message: "Not authorized." });
    if (session.status !== "active")
      return res.status(400).json({ message: "Session is not active." });

    // Keep what happened in the room: it lives in memory only while live.
    const report = buildReport(session.sessionCode);
    session.status = "completed";
    session.endedAt = new Date();
    session.summary = report ? report.summary : {};
    session.questions = report ? report.questions : [];
    await session.save();

    notifySessionEnded(req.app.get("io"), session.sessionCode);
    res.status(200).json({ message: "Session ended.", session });
  } catch (error) {
    console.error("End session failed:", error);
    res.status(500).json({ message: "Server error ending session." });
  }
};

// @desc    Delete a session
// @route   DELETE /api/sessions/:id
exports.deleteSession = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Session not found." });
    const session = await Session.findById(req.params.id);
    if (!session)
      return res.status(404).json({ message: "Session not found." });
    if (session.speaker.toString() !== req.user.id)
      return res.status(403).json({ message: "User not authorized." });
    await session.deleteOne();

    // Anyone still connected to a deleted session should be let go.
    if (session.status !== "completed") {
      notifySessionEnded(req.app.get("io"), session.sessionCode);
    }
    res.status(200).json({ message: "Session deleted successfully." });
  } catch (error) {
    res.status(500).json({ message: "Server error while deleting session." });
  }
};

// @desc    Update a session
// @route   PUT /api/sessions/:id
exports.updateSession = async (req, res) => {
  try {
    const { error, values } = parseSessionFields(req.body);
    if (error) return res.status(400).json({ message: error });

    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Session not found." });
    const session = await Session.findById(req.params.id);
    if (!session)
      return res.status(404).json({ message: "Session not found." });
    if (session.speaker.toString() !== req.user.id)
      return res.status(403).json({ message: "User not authorized." });
    if (session.status !== "upcoming")
      return res
        .status(400)
        .json({ message: "Only upcoming sessions can be updated." });

    session.title = values.title;
    session.scheduledFor = values.scheduledFor;
    session.gracePeriod = values.gracePeriod;
    await session.save();

    notifySessionUpdated(session);
    res.status(200).json(session);
  } catch (error) {
    res.status(500).json({ message: "Server error while updating session." });
  }
};

// @desc    Join a session (public route)
// @route   POST /api/sessions/join
exports.joinSession = async (req, res) => {
  try {
    const sessionCode =
      typeof req.body?.sessionCode === "string"
        ? req.body.sessionCode.trim()
        : "";
    if (!sessionCode)
      return res.status(400).json({ message: "Session code is required." });

    const session = await Session.findOne({ sessionCode });
    if (!session)
      return res.status(404).json({ message: "Session not found." });

    if (session.status === "completed") {
      return res
        .status(403)
        .json({ message: "This session has already ended." });
    }
    // Upcoming sessions can be joined too: the audience waits in the lobby
    // until the speaker goes live.
    res.status(200).json({
      message: "Session joined.",
      sessionCode: session.sessionCode,
      status: session.status,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error joining session." });
  }
};

// @desc    Get public session info by session code
// @route   GET /api/sessions/public/:sessionCode
exports.getPublicSession = async (req, res) => {
  try {
    const session = await Session.findOne({
      sessionCode: req.params.sessionCode,
    }).select("title status scheduledFor gracePeriod startedAt");
    if (!session)
      return res.status(404).json({ message: "Session not found." });
    res.status(200).json(session);
  } catch (error) {
    res.status(500).json({ message: "Server error fetching session." });
  }
};
