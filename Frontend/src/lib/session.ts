export type SessionStatus = "upcoming" | "active" | "completed";

export interface Session {
  _id: string;
  title: string;
  sessionCode: string;
  status: SessionStatus;
  scheduledFor: string;
  gracePeriod: number;
  startedAt?: string;
  endedAt?: string;
  createdAt?: string;
}

// What the audience is allowed to know about a session.
export interface PublicSession {
  title: string;
  status: SessionStatus;
  scheduledFor: string;
  gracePeriod: number;
  startedAt?: string;
}

export interface LiveStats {
  audience: number;
  positive: number;
  negative: number;
}

export interface FeedbackSummary {
  ratings: Record<string, number>;
  ratingCount: number;
  averageRating: number | null;
  issues: Record<string, number>;
}

export type VoteType = "positive" | "negative";

// Minutes after going live before the audience can vote.
export const GRACE_OPTIONS = [1, 2, 5, 10, 15, 20, 30];

// Quick reasons an audience member can attach to a "Losing me" vote.
export const ISSUE_OPTIONS = [
  "Speaking too fast",
  "Content is unclear",
  "Not engaging enough",
  "Hard to hear",
  "Too much detail",
];

export const SESSION_CODE_LENGTH = 6;

export const joinUrl = (sessionCode: string) =>
  `${window.location.origin}/join?code=${sessionCode}`;

// Timestamp (ms) at which voting opens, or null if it cannot be known yet.
// Sessions started before startedAt was recorded open immediately.
export const votingOpensAt = (session: {
  status: SessionStatus;
  startedAt?: string;
  gracePeriod: number;
}): number | null => {
  if (session.status !== "active") return null;
  if (!session.startedAt) return 0;
  return (
    new Date(session.startedAt).getTime() +
    (Number(session.gracePeriod) || 0) * 60 * 1000
  );
};

export type EngagementLevel = "idle" | "high" | "medium" | "low";

export interface Engagement {
  percent: number | null;
  level: EngagementLevel;
  label: string;
  hint: string;
}

// Engagement is the share of "Engaged" votes among everyone who has voted.
// Below 40% the speaker gets an alert.
export const ALERT_THRESHOLD = 40;
export const HEALTHY_THRESHOLD = 60;

export const getEngagement = (positive: number, negative: number): Engagement => {
  const total = positive + negative;
  if (total === 0) {
    return {
      percent: null,
      level: "idle",
      label: "No votes yet",
      hint: "The gauge moves as soon as the first vote comes in.",
    };
  }
  const percent = Math.round((positive / total) * 100);
  if (percent >= HEALTHY_THRESHOLD) {
    return {
      percent,
      level: "high",
      label: "You have the room",
      hint: "The audience is with you. Keep going.",
    };
  }
  if (percent >= ALERT_THRESHOLD) {
    return {
      percent,
      level: "medium",
      label: "Holding, but slipping",
      hint: "Attention is mixed. A question or an example can pull people back.",
    };
  }
  return {
    percent,
    level: "low",
    label: "You are losing the room",
    hint: "Change something now: slow down, recap, or ask the audience a question.",
  };
};

export const levelTextClass: Record<EngagementLevel, string> = {
  idle: "text-muted-foreground",
  high: "text-engaged",
  medium: "text-warning",
  low: "text-losing",
};

// ---------- Session report ----------

// One sample of the live numbers. t = seconds since the session started.
export interface TimelinePoint {
  t: number;
  audience: number;
  positive: number;
  negative: number;
}

export interface SessionSummary {
  peakAudience: number;
  totalVoters: number;
  finalPositive: number;
  finalNegative: number;
  finalEngagement: number | null;
  averageEngagement: number | null;
  lowestEngagement: number | null;
  alertCount: number;
  ratings: Record<string, number>;
  ratingCount: number;
  averageRating: number | null;
  issues: { label: string; count: number }[];
  reactions: Record<string, number>;
  pulseChecks: number[];
  // Not included when sessions are listed, only when one is fetched.
  timeline?: TimelinePoint[];
}

export interface StoredQuestion {
  text: string;
  votes: number;
  answered: boolean;
  askedAt?: number;
}

export interface SessionWithReport extends Session {
  summary?: SessionSummary;
  questions?: StoredQuestion[];
}

export const engagementPercent = (positive: number, negative: number) => {
  const total = positive + negative;
  return total > 0 ? Math.round((positive / total) * 100) : null;
};

// ---------- Live extras ----------

export interface LiveQuestion {
  id: number;
  text: string;
  votes: number;
  answered: boolean;
}

export const MAX_QUESTION_LENGTH = 200;

export const REACTIONS = [
  { key: "clap", emoji: "👏", label: "Applause" },
  { key: "fire", emoji: "🔥", label: "On fire" },
  { key: "laugh", emoji: "😂", label: "Funny" },
  { key: "mind", emoji: "🤯", label: "Mind blown" },
  { key: "heart", emoji: "❤️", label: "Love it" },
] as const;

export type ReactionKey = (typeof REACTIONS)[number]["key"];
