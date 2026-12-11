import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import {
  Activity,
  Check,
  CircleAlert,
  Clock,
  PartyPopper,
  ShieldCheck,
  Star,
  ThumbsDown,
  ThumbsUp,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import LiveHeader from "@/components/LiveHeader";
import { LiveDot } from "@/components/StatusBadge";
import { MessageState, PageLoader } from "@/components/PageState";
import AskQuestions from "@/components/live/AskQuestions";
import ReactionBar from "@/components/live/ReactionBar";
import { emitWithAck } from "@/lib/socket";
import { useNow } from "@/hooks/use-now";
import { API_BASE_URL, ApiError, apiFetch, errorMessage } from "@/lib/api";
import { formatCountdown, formatDateTime } from "@/lib/datetime";
import {
  ISSUE_OPTIONS,
  LiveQuestion,
  PublicSession,
  ReactionKey,
  VoteType,
  votingOpensAt,
} from "@/lib/session";
import { cn } from "@/lib/utils";

// How often the page re-checks the session over HTTP. The socket normally
// delivers start/end instantly; this covers missed events.
const POLL_INTERVAL_MS = 15000;

const storage = {
  get(key: string) {
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      window.sessionStorage.setItem(key, value);
    } catch {
      // Private mode: the vote simply is not remembered across reloads.
    }
  },
};

// A random id for this browser tab. It carries no personal information and
// only stops one person's detailed feedback from being counted twice.
const getVoterId = (sessionCode: string) => {
  const key = `micdrop-voter-${sessionCode}`;
  let id = storage.get(key);
  if (!id) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    storage.set(key, id);
  }
  return id;
};

const buzz = (pattern: number | number[]) => {
  if ("vibrate" in navigator) navigator.vibrate(pattern);
};

interface VoteButtonProps {
  type: VoteType;
  selected: boolean;
  dimmed: boolean;
  onVote: (type: VoteType) => void;
}

const VoteButton = ({ type, selected, dimmed, onVote }: VoteButtonProps) => {
  const positive = type === "positive";
  const Icon = positive ? ThumbsUp : ThumbsDown;
  return (
    <button
      type="button"
      onClick={() => onVote(type)}
      aria-pressed={selected}
      className={cn(
        "relative flex min-h-[9.5rem] flex-1 select-none flex-col items-center justify-center gap-2 rounded-3xl px-6 py-6 transition-all duration-200 active:scale-[0.97]",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background",
        // The button that is not the current vote steps back to an outline,
        // but stays fully readable and tappable.
        dimmed
          ? positive
            ? "border-2 border-engaged/50 bg-engaged/10 text-engaged"
            : "border-2 border-losing/50 bg-losing/10 text-losing"
          : positive
          ? "bg-engaged text-engaged-foreground"
          : "bg-losing text-losing-foreground",
        selected &&
          (positive
            ? "ring-4 ring-engaged ring-offset-4 ring-offset-background"
            : "ring-4 ring-losing ring-offset-4 ring-offset-background")
      )}
    >
      {selected && (
        <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-black/20 px-2.5 py-1 text-xs font-bold uppercase tracking-wide">
          <Check className="h-3.5 w-3.5" /> Your vote
        </span>
      )}
      <Icon className="h-11 w-11" aria-hidden="true" />
      <span className="font-display text-3xl font-extrabold">
        {positive ? "Engaged" : "Losing me"}
      </span>
      <span className="text-sm font-medium opacity-90">
        {positive ? "I'm following and interested" : "I'm lost, bored or drifting"}
      </span>
    </button>
  );
};

const AudienceVoting = () => {
  const { sessionCode = "" } = useParams<{ sessionCode: string }>();

  const socketRef = useRef<Socket | null>(null);
  const voteRef = useRef<VoteType | null>(null);
  const needsResync = useRef(false);
  const loadedRef = useRef(false);

  const [session, setSession] = useState<PublicSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);

  const [currentVote, setCurrentVote] = useState<VoteType | null>(() => {
    const saved = storage.get(`micdrop-vote-${sessionCode}`);
    return saved === "positive" || saved === "negative" ? saved : null;
  });
  const [rating, setRating] = useState<number | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const [voteRejected, setVoteRejected] = useState(false);
  // The speaker cleared the votes and wants a fresh read of the room.
  const [pulseAsked, setPulseAsked] = useState(false);
  const [questions, setQuestions] = useState<LiveQuestion[]>([]);
  const [upvoted, setUpvoted] = useState<number[]>([]);

  voteRef.current = currentVote;

  const status = session?.status;
  const opensAt = session ? votingOpensAt(session) : null;
  const now = useNow(1000, status === "active" && opensAt !== null && opensAt > 0);
  const graceSecondsLeft =
    opensAt === null ? 0 : Math.max(0, Math.ceil((opensAt - now) / 1000));
  const votingOpen = status === "active" && graceSecondsLeft === 0;
  const votingOpenRef = useRef(votingOpen);
  votingOpenRef.current = votingOpen;

  // --- Session info: load once, then keep it fresh ---
  const refreshSession = useCallback(async () => {
    try {
      const data = await apiFetch<PublicSession>(
        `/api/sessions/public/${sessionCode}`
      );
      loadedRef.current = true;
      setSession((prev) =>
        // Once a start time is known, keep it: the countdown should not jump
        // if this device's clock differs from the server's.
        data.status === "active" && prev?.startedAt
          ? { ...data, startedAt: prev.startedAt }
          : data
      );
      setErrorText(null);
    } catch (err) {
      if (loadedRef.current) {
        // A session that existed and is now gone was ended by the speaker.
        // Anything else is a network hiccup: keep what we have.
        if (err instanceof ApiError && err.status === 404) {
          setSession((prev) => (prev ? { ...prev, status: "completed" } : prev));
        }
      } else if (err instanceof ApiError && err.status === 404) {
        setErrorText(
          "We can't find a session with that code. Check the code on the speaker's screen."
        );
      } else {
        setErrorText(errorMessage(err, "Could not load the session."));
      }
    } finally {
      setLoading(false);
    }
  }, [sessionCode]);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const isOver = status === "completed";
  const hasSession = !!session;

  useEffect(() => {
    if (!hasSession || isOver) return;
    const timer = setInterval(refreshSession, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [hasSession, isOver, refreshSession]);

  // --- Live connection ---
  useEffect(() => {
    if (!hasSession || isOver) return;

    const socket = io(API_BASE_URL);
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      needsResync.current = true;
      socket.emit("join-session", sessionCode, {
        voterId: getVoterId(sessionCode),
      });
    });
    socket.on("disconnect", () => setConnected(false));

    // The first stats update after (re)connecting means the server has put us
    // in the room: a phone that slept and reconnected re-sends its vote.
    socket.on("update-stats", () => {
      if (!needsResync.current) return;
      needsResync.current = false;
      if (voteRef.current && votingOpenRef.current) {
        socket.emit("submit-vote", {
          sessionCode,
          voteType: voteRef.current,
        });
      }
    });

    socket.on(
      "session-started",
      (payload?: { gracePeriod?: number }) => {
        buzz(60);
        setSession((prev) =>
          prev
            ? {
                ...prev,
                status: "active",
                // Count down from the moment the event arrived on this device.
                startedAt: new Date().toISOString(),
                gracePeriod: payload?.gracePeriod ?? prev.gracePeriod,
              }
            : prev
        );
      }
    );

    socket.on("session-ended", () => {
      setSession((prev) => (prev ? { ...prev, status: "completed" } : prev));
    });

    socket.on("votes-reset", () => {
      buzz([80, 60, 80]);
      setPulseAsked(true);
      setCurrentVote(null);
      storage.set(`micdrop-vote-${sessionCode}`, "");
    });

    socket.on("questions-update", (list: LiveQuestion[]) =>
      setQuestions(Array.isArray(list) ? list : [])
    );
    socket.on("my-questions", (mine: { upvoted?: number[] }) =>
      setUpvoted(mine?.upvoted ?? [])
    );

    // The server says voting is not open (yet): trust it and re-check.
    socket.on("vote-rejected", () => {
      setVoteRejected(true);
      setCurrentVote(null);
      storage.set(`micdrop-vote-${sessionCode}`, "");
      refreshSession();
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [hasSession, isOver, sessionCode, refreshSession]);

  // --- Actions ---
  const handleVote = (vote: VoteType) => {
    if (!votingOpen) return;
    buzz(15);
    setVoteRejected(false);
    setPulseAsked(false);
    if (vote !== currentVote) {
      setCurrentVote(vote);
      storage.set(`micdrop-vote-${sessionCode}`, vote);
    }
    // If the connection is down the vote is kept and sent on reconnect.
    socketRef.current?.emit("submit-vote", { sessionCode, voteType: vote });
  };

  const handleRating = (value: number) => {
    setRating(value);
    socketRef.current?.emit("submit-feedback", {
      sessionCode,
      feedbackType: "positive",
      details: { rating: String(value) },
    });
  };

  const toggleIssue = (issue: string) => {
    const next = issues.includes(issue)
      ? issues.filter((item) => item !== issue)
      : [...issues, issue];
    setIssues(next);
    socketRef.current?.emit("submit-feedback", {
      sessionCode,
      feedbackType: "negative",
      details: { issues: next },
    });
  };

  const handleReact = (reaction: ReactionKey) => {
    buzz(10);
    socketRef.current?.emit("send-reaction", { sessionCode, reaction });
  };

  // Resolves to an error message, or null when the question went through.
  const handleAsk = async (text: string) => {
    const ack = await emitWithAck<{ ok: boolean; id?: number; message?: string }>(
      socketRef.current,
      "ask-question",
      { sessionCode, text }
    );
    if (!ack) return "Couldn't send your question. Check your connection and try again.";
    if (!ack.ok) return ack.message ?? "Your question could not be added.";
    if (typeof ack.id === "number") {
      const id = ack.id;
      setUpvoted((current) => (current.includes(id) ? current : [...current, id]));
    }
    return null;
  };

  const handleUpvote = (questionId: number) => {
    setUpvoted((current) =>
      current.includes(questionId)
        ? current.filter((id) => id !== questionId)
        : [...current, questionId]
    );
    socketRef.current?.emit("upvote-question", { sessionCode, questionId });
  };

  const questionsButton = (
    <AskQuestions
      questions={questions}
      upvoted={upvoted}
      onAsk={handleAsk}
      onUpvote={handleUpvote}
    />
  );

  // --- Render ---
  if (loading) {
    return (
      <>
        <LiveHeader homePath="/" />
        <PageLoader label="Finding your session..." />
      </>
    );
  }

  if (!session) {
    return (
      <>
        <LiveHeader homePath="/" />
        <MessageState
          tone="error"
          icon={<CircleAlert />}
          title="Session not found"
          description={errorText || "This session could not be loaded."}
        >
          <Button asChild size="lg">
            <Link to="/join">Enter a code</Link>
          </Button>
        </MessageState>
      </>
    );
  }

  if (isOver) {
    return (
      <>
        <LiveHeader homePath="/" title={session.title} />
        <MessageState
          icon={<PartyPopper />}
          title="That's a wrap"
          description={`"${session.title}" has ended. Thanks for helping the speaker read the room.`}
        >
          <Button asChild size="lg">
            <Link to="/join">Join another session</Link>
          </Button>
        </MessageState>
      </>
    );
  }

  const graceTotalSeconds = Math.max(1, session.gracePeriod * 60);

  return (
    <div className="spotlight flex min-h-[100dvh] flex-col bg-background">
      <LiveHeader homePath="/" title={session.title}>
        {status === "active" && (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-losing">
            <LiveDot /> Live
          </span>
        )}
      </LiveHeader>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pt-5 pb-safe sm:px-6">
        {!connected && (
          <p
            role="status"
            className="mb-4 flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-medium text-warning"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            Reconnecting... your vote will be sent as soon as you're back.
          </p>
        )}

        {/* ---------- Lobby: the speaker has not started yet ---------- */}
        {status === "upcoming" && (
          <div
            className="flex flex-1 flex-col items-center justify-center py-10 text-center animate-rise"
            aria-live="polite"
          >
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/15 text-primary">
              <Clock className="h-8 w-8" />
            </div>
            <p className="eyebrow mt-6">You're in</p>
            <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">
              {session.title}
            </h1>
            <p className="mt-3 text-lg text-muted-foreground">
              Waiting for the speaker to start.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Scheduled for {formatDateTime(session.scheduledFor)}
            </p>
            <div className="mt-8 flex gap-2" aria-hidden="true">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary"
                  style={{ animationDelay: `${dot * 150}ms` }}
                />
              ))}
            </div>
            <p className="mt-8 max-w-xs text-sm text-muted-foreground">
              Keep this page open. The voting buttons appear here on their own.
            </p>
          </div>
        )}

        {/* ---------- Grace period: live, voting still locked ---------- */}
        {status === "active" && !votingOpen && (
          <div
            className="flex flex-1 flex-col items-center justify-center py-10 text-center animate-rise"
            role="timer"
            aria-live="off"
          >
            <p className="eyebrow">The talk has started</p>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
              Voting opens in
            </h1>
            <p className="mt-4 font-display text-7xl font-extrabold tabular-nums text-primary sm:text-8xl">
              {formatCountdown(graceSecondsLeft)}
            </p>
            <div className="mt-6 h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-1000 ease-linear"
                style={{
                  width: `${Math.min(
                    100,
                    ((graceTotalSeconds - graceSecondsLeft) / graceTotalSeconds) * 100
                  )}%`,
                }}
              />
            </div>
            <p className="mt-6 max-w-xs text-muted-foreground">
              Every speaker gets a few minutes to warm up. Listen in, the
              buttons unlock by themselves.
            </p>
            <div className="mt-8 w-full max-w-sm">{questionsButton}</div>
          </div>
        )}

        {/* ---------- Voting ---------- */}
        {votingOpen && (
          <div className="flex flex-1 flex-col animate-rise">
            {pulseAsked && (
              <p
                role="status"
                className="mb-4 flex items-center gap-2 rounded-xl border border-primary/50 bg-primary/10 px-4 py-3 text-sm font-semibold animate-rise"
              >
                <Activity className="h-4 w-4 shrink-0 text-primary" />
                Pulse check: the speaker cleared the votes and is asking again.
              </p>
            )}
            <div className="mb-4 text-center">
              <h1 className="text-2xl font-extrabold sm:text-3xl">
                How is it going right now?
              </h1>
              <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
                {voteRejected
                  ? "Voting isn't open just yet. Give it a moment and tap again."
                  : currentVote
                  ? "Got it. Tap the other button any time your mind changes."
                  : "Tap one. You can change it as often as you like."}
              </p>
            </div>

            <div className="flex flex-1 flex-col gap-4 sm:flex-row">
              <VoteButton
                type="positive"
                selected={currentVote === "positive"}
                dimmed={currentVote === "negative"}
                onVote={handleVote}
              />
              <VoteButton
                type="negative"
                selected={currentVote === "negative"}
                dimmed={currentVote === "positive"}
                onVote={handleVote}
              />
            </div>

            {/* Optional detail, one tap each. Nothing to submit. */}
            <div className={cn("mt-5", currentVote && "min-h-[8.5rem]")}>
              {currentVote === "positive" && (
                <section className="surface p-4 text-center animate-rise">
                  <h2 className="font-display text-base font-semibold">
                    Rate the talk so far{" "}
                    <span className="font-sans text-sm font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </h2>
                  <div
                    className="mt-2 flex justify-center gap-1"
                    role="radiogroup"
                    aria-label="Rating out of 5"
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={rating === star}
                        aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
                        onClick={() => handleRating(star)}
                        className="grid h-12 w-12 place-items-center rounded-xl transition-transform active:scale-90"
                      >
                        <Star
                          className={cn(
                            "h-8 w-8 transition-colors",
                            rating !== null && star <= rating
                              ? "fill-warning text-warning"
                              : "text-muted-foreground/50"
                          )}
                        />
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 h-5 text-sm text-muted-foreground" aria-live="polite">
                    {rating !== null && "Thanks, sent to the speaker."}
                  </p>
                </section>
              )}

              {currentVote === "negative" && (
                <section className="surface p-4 animate-rise">
                  <h2 className="text-center font-display text-base font-semibold">
                    What's getting in the way?{" "}
                    <span className="font-sans text-sm font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </h2>
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {ISSUE_OPTIONS.map((issue) => {
                      const active = issues.includes(issue);
                      return (
                        <button
                          key={issue}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleIssue(issue)}
                          className={cn(
                            "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors",
                            active
                              ? "border-losing bg-losing text-losing-foreground"
                              : "border-input bg-background hover:border-losing/60"
                          )}
                        >
                          {active && <Check className="h-4 w-4" />}
                          {issue}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>

            <div className="mt-4 space-y-3">
              <ReactionBar onReact={handleReact} />
              {questionsButton}
            </div>
          </div>
        )}

        <p className="mt-4 pb-2 text-center text-xs text-muted-foreground">
          <ShieldCheck className="-mt-0.5 mr-1 inline h-3.5 w-3.5" />
          Anonymous. The speaker only sees totals, never who voted.
        </p>
      </main>
    </div>
  );
};

export default AudienceVoting;
