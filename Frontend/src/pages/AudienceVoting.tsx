import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import { Star, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import LiveHeader from "@/components/LiveHeader";
import { LiveDot } from "@/components/StatusBadge";
import { MessageState, PageLoader } from "@/components/PageState";
import AskQuestions from "@/components/live/AskQuestions";
import ReactionBar from "@/components/live/ReactionBar";
import ReasonList from "@/components/live/ReasonList";
import VoteButton from "@/components/live/VoteButton";
import { emitWithAck } from "@/lib/socket";
import { useNow } from "@/hooks/use-now";
import { API_BASE_URL, ApiError, apiFetch, errorMessage } from "@/lib/api";
import { formatCountdown, formatDateTime } from "@/lib/datetime";
import {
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
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <LiveHeader homePath="/" title={session.title}>
        {status === "active" && (
          <span className="inline-flex items-center gap-2 text-sm font-semibold">
            <LiveDot /> Live
          </span>
        )}
      </LiveHeader>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pt-6 pb-safe sm:px-6">
        {!connected && (
          <p
            role="status"
            className="mb-5 flex items-center gap-2 border-l-2 border-warning pl-3 text-sm font-medium text-warning"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            Reconnecting... your vote will be sent as soon as you're back.
          </p>
        )}

        {/* ---------- Lobby: the speaker has not started yet ---------- */}
        {status === "upcoming" && (
          <div className="flex-1 py-6" aria-live="polite">
            <p className="text-lg font-semibold">You're in.</p>
            <h1 className="mt-2 text-4xl font-extrabold tracking-[-0.02em] sm:text-5xl">
              {session.title}
            </h1>
            <p className="mt-6 border-t pt-6 text-lg">
              Waiting for the speaker to start.
            </p>
            <p className="mt-1 text-muted-foreground">
              Scheduled for {formatDateTime(session.scheduledFor)}
            </p>
            <p className="mt-6 text-muted-foreground">
              Keep this page open. The voting buttons appear here on their own.
            </p>
          </div>
        )}

        {/* ---------- Grace period: live, voting still locked ---------- */}
        {status === "active" && !votingOpen && (
          <div className="flex-1 py-6" role="timer" aria-live="off">
            <h1 className="text-2xl font-bold sm:text-3xl">
              The talk has started. Voting opens in
            </h1>
            <p className="mt-4 font-display text-8xl font-extrabold leading-none tracking-tight tabular-nums sm:text-9xl">
              {formatCountdown(graceSecondsLeft)}
            </p>
            <div className="mt-6 h-2 w-full overflow-hidden rounded-sm bg-accent">
              <div
                className="h-full bg-foreground transition-[width] duration-1000 ease-linear"
                style={{
                  width: `${Math.min(
                    100,
                    ((graceTotalSeconds - graceSecondsLeft) / graceTotalSeconds) * 100
                  )}%`,
                }}
              />
            </div>
            <p className="mt-6 max-w-sm text-muted-foreground">
              Every speaker gets a few minutes to warm up. Listen in, the
              buttons unlock by themselves.
            </p>
            <div className="mt-8">{questionsButton}</div>
          </div>
        )}

        {/* ---------- Voting ---------- */}
        {votingOpen && (
          <div className="flex flex-1 flex-col">
            {pulseAsked && (
              <p
                role="status"
                className="mb-5 border-l-2 border-brand pl-3 text-sm font-semibold"
              >
                Pulse check: the speaker cleared the votes and is asking again.
              </p>
            )}
            <h1 className="text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
              How is it going right now?
            </h1>
            <p className="mt-1 text-muted-foreground" aria-live="polite">
              {voteRejected
                ? "Voting isn't open just yet. Give it a moment and tap again."
                : currentVote
                ? "Got it. Tap the other button any time your mind changes."
                : "Tap one. You can change it as often as you like."}
            </p>

            <div className="mt-5 flex flex-col gap-3">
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
            {currentVote === "positive" && (
              <section className="mt-6">
                <h2 className="font-sans text-base font-semibold tracking-normal">
                  Rate the talk so far{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </h2>
                <div
                  className="-ml-2 mt-1 flex"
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
                      className="grid h-12 w-12 place-items-center rounded-lg"
                    >
                      <Star
                        className={cn(
                          "h-8 w-8",
                          rating !== null && star <= rating
                            ? "fill-foreground text-foreground"
                            : "text-input"
                        )}
                      />
                    </button>
                  ))}
                </div>
                <p className="h-5 text-sm text-muted-foreground" aria-live="polite">
                  {rating !== null && "Thanks, sent to the speaker."}
                </p>
              </section>
            )}

            {currentVote === "negative" && (
              <section className="mt-6">
                <h2 className="mb-2 font-sans text-base font-semibold tracking-normal">
                  What's getting in the way?{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </h2>
                <ReasonList selected={issues} onToggle={toggleIssue} />
              </section>
            )}

            <div className="mt-8 space-y-3">
              <ReactionBar onReact={handleReact} />
              {questionsButton}
            </div>
          </div>
        )}

        <p className="mt-8 border-t py-4 text-sm text-muted-foreground">
          Anonymous. The speaker only sees totals, never who voted.
        </p>
      </main>
    </div>
  );
};

export default AudienceVoting;
