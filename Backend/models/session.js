const mongoose = require('mongoose');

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
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Session', sessionSchema);
