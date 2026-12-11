const mongoose = require('mongoose');

// One sample of the live numbers. t = seconds since the session started.
const timelinePointSchema = new mongoose.Schema(
  {
    t: Number,
    audience: Number,
    positive: Number,
    negative: Number,
  },
  { _id: false }
);

// What is kept of a session once it has ended (the report).
const summarySchema = new mongoose.Schema(
  {
    peakAudience: { type: Number, default: 0 },
    totalVoters: { type: Number, default: 0 },
    finalPositive: { type: Number, default: 0 },
    finalNegative: { type: Number, default: 0 },
    finalEngagement: { type: Number, default: null },
    averageEngagement: { type: Number, default: null },
    lowestEngagement: { type: Number, default: null },
    alertCount: { type: Number, default: 0 },
    ratings: { type: Map, of: Number, default: {} },
    ratingCount: { type: Number, default: 0 },
    averageRating: { type: Number, default: null },
    issues: [{ _id: false, label: String, count: Number }],
    reactions: { type: Map, of: Number, default: {} },
    // Moments the speaker asked the room for a fresh vote (seconds since start).
    pulseChecks: [Number],
    timeline: [timelinePointSchema],
  },
  { _id: false }
);

const questionSchema = new mongoose.Schema(
  {
    text: String,
    votes: { type: Number, default: 0 },
    answered: { type: Boolean, default: false },
    askedAt: Number, // seconds since the session started
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  sessionCode: {
    type: String,
    required: true,
    unique: true,
  },
  speaker: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  status: {
    type: String,
    enum: ['upcoming', 'active', 'completed'],
    default: 'upcoming',
  },
  scheduledFor: {
    type: Date,
    required: true,
  },
  // Minutes after the session goes live before the audience can vote.
  gracePeriod: {
    type: Number,
    required: true,
  },
  // Set when the speaker starts / ends the session.
  startedAt: {
    type: Date,
  },
  endedAt: {
    type: Date,
  },
  // Filled in when the session ends.
  summary: summarySchema,
  questions: [questionSchema],
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Session', sessionSchema);
