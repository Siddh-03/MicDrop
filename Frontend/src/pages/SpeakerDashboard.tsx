import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import { ChevronDown, Loader2, Play, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import Figures from "@/components/Figures";
import LiveHeader from "@/components/LiveHeader";
import SessionShare from "@/components/SessionShare";
import StatusBadge from "@/components/StatusBadge";
import FeedbackPanel from "@/components/live/FeedbackPanel";
import QuestionsPanel from "@/components/live/QuestionsPanel";
import RoomReadout from "@/components/live/RoomReadout";
import {
  FloatingReaction,
  ReactionFloaters,
  ReactionTotals,
} from "@/components/live/ReactionStream";
import TimeSeriesChart from "@/components/charts/TimeSeriesChart";
import { emitWithAck } from "@/lib/socket";
import { MessageState, PageLoader } from "@/components/PageState";
import { useNow } from "@/hooks/use-now";
import { API_BASE_URL, apiFetch, errorMessage } from "@/lib/api";
import { formatCountdown, formatDateTime } from "@/lib/datetime";
import {
  ALERT_THRESHOLD,
  engagementPercent,
  FeedbackSummary,
  getEngagement,
  LiveQuestion,
  LiveStats,
  ReactionKey,
  Session,
  TimelinePoint,
  votingOpensAt,
} from "@/lib/session";
import { cn } from "@/lib/utils";

const EMPTY_STATS: LiveStats = { audience: 0, positive: 0, negative: 0 };

// How many reaction emoji can be on screen at once.
const MAX_FLOATERS = 24;

interface JoinAck {
  ok: boolean;
  role?: "speaker" | "audience";
}

const SpeakerDashboard = () => {
  const { sessionCode = "" } = useParams<{ sessionCode: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stats, setStats] = useState<LiveStats>(EMPTY_STATS);
  const [feedback, setFeedback] = useState<FeedbackSummary | null>(null);
  const [connected, setConnected] = useState(false);
  // Until the server confirms this socket as the speaker, assume it is being
  // counted as one of the audience (older servers always did that).
  const [countedAsAudience, setCountedAsAudience] = useState(true);

  const [isStarting, setIsStarting] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [showShare, setShowShare] = useState(false);
  // Numbers at the moment the session was ended from this screen.
  const [finalStats, setFinalStats] = useState<LiveStats | null>(null);

  // Live extras: trend, questions, reactions, pulse check.
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [pulseChecks, setPulseChecks] = useState<number[]>([]);
  const [questions, setQuestions] = useState<LiveQuestion[]>([]);
  const [reactionTotals, setReactionTotals] = useState<Record<string, number>>({});
  const [floaters, setFloaters] = useState<FloatingReaction[]>([]);
  const [isPulsing, setIsPulsing] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const floaterId = useRef(0);
  const wasAlerting = useRef(false);

  // Load the session.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiFetch<Session>(`/api/sessions/${sessionCode}`)
      .then((data) => {
        if (!cancelled) setSession(data);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err, "Could not load the session."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionCode]);

  // Live connection. It is opened before the session starts too, so the
  // speaker can see people arriving in the lobby.
  const shouldConnect = !!session && session.status !== "completed";
  useEffect(() => {
    if (!shouldConnect) return;

    // The auth cookie lets the server recognise this socket as the speaker.
    const socket = io(API_BASE_URL, { withCredentials: true });
    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      socket.emit(
        "join-session",
        sessionCode,
        { role: "speaker" },
        (ack: JoinAck) => setCountedAsAudience(ack?.role !== "speaker")
      );
    });
    socket.on("disconnect", () => setConnected(false));

    socket.on("update-stats", (next: LiveStats) => {
      setStats({
        audience: Number(next.audience) || 0,
        positive: Number(next.positive) || 0,
        negative: Number(next.negative) || 0,
      });
    });
    socket.on("feedback-summary", (summary: FeedbackSummary) =>
      setFeedback(summary)
    );

    socket.on(
      "session-timeline",
      (data: { timeline?: TimelinePoint[]; pulseChecks?: number[] }) => {
        setTimeline(data?.timeline ?? []);
        setPulseChecks(data?.pulseChecks ?? []);
      }
    );
    socket.on("timeline-point", (point: TimelinePoint) =>
      setTimeline((current) => [...current, point])
    );
    socket.on("questions-update", (list: LiveQuestion[]) =>
      setQuestions(Array.isArray(list) ? list : [])
    );
    socket.on("reaction-totals", (totals: Record<string, number>) =>
      setReactionTotals(totals ?? {})
    );
    socket.on(
      "reaction",
      (data: { reaction: ReactionKey; totals: Record<string, number> }) => {
        setReactionTotals(data.totals ?? {});
        const id = ++floaterId.current;
        setFloaters((current) => [
          ...current.slice(-(MAX_FLOATERS - 1)),
          { id, key: data.reaction, left: 8 + Math.random() * 80 },
        ]);
        setTimeout(
          () => setFloaters((current) => current.filter((f) => f.id !== id)),
          2300
        );
      }
    );

    // Started or ended from another tab or device.
    socket.on("session-started", (payload?: { startedAt?: string }) => {
      setSession((prev) =>
        prev && prev.status === "upcoming"
          ? {
              ...prev,
              status: "active",
              startedAt: payload?.startedAt ?? new Date().toISOString(),
            }
          : prev
      );
    });
    socket.on("session-ended", () => {
      setSession((prev) => (prev ? { ...prev, status: "completed" } : prev));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [shouldConnect, sessionCode]);

  const isLive = session?.status === "active";
  const now = useNow(1000, isLive);

  const audience = Math.max(0, stats.audience - (countedAsAudience ? 1 : 0));
  const totalVotes = stats.positive + stats.negative;
  const engagement = getEngagement(stats.positive, stats.negative);
  const isAlerting = isLive && engagement.level === "low";

  // A nudge only the speaker can feel, when the room starts slipping.
  useEffect(() => {
    if (isAlerting && !wasAlerting.current && "vibrate" in navigator) {
      navigator.vibrate([200, 100, 200]);
    }
    wasAlerting.current = isAlerting;
  }, [isAlerting]);

  const handleStartSession = async () => {
    setIsStarting(true);
    try {
      const data = await apiFetch<{ session: Session }>(
        `/api/sessions/${sessionCode}/start`,
        { method: "PATCH" }
      );
      // Older servers do not record when the session started.
      setSession({
        ...data.session,
        startedAt: data.session.startedAt ?? new Date().toISOString(),
      });
      toast({ title: "You're live", description: "The audience can see it too." });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not start the session",
        description: errorMessage(err),
      });
    } finally {
      setIsStarting(false);
    }
  };

  const handleEndSession = async () => {
    setIsEnding(true);
    try {
      const data = await apiFetch<{ session: Session }>(
        `/api/sessions/${sessionCode}/end`,
        { method: "PATCH" }
      );
      setFinalStats({ ...stats, audience });
      setSession(data.session);
      setConfirmEnd(false);
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Could not end the session",
        description: errorMessage(err),
      });
    } finally {
      setIsEnding(false);
    }
  };

  // Wipe the current votes and ask the room to vote again.
  const handlePulseCheck = async () => {
    setIsPulsing(true);
    const ack = await emitWithAck(socketRef.current, "pulse-check", {
      sessionCode,
    });
    setIsPulsing(false);
    if (ack?.ok) {
      toast({
        title: "Pulse check sent",
        description: "Votes are cleared. The room is voting again.",
      });
    } else {
      toast({
        variant: "destructive",
        title: "Pulse check not sent",
        description: ack?.message ?? "The live connection did not respond.",
      });
    }
  };

  const handleQuestionUpdate = (
    questionId: number,
    action: "answered" | "reopen" | "dismiss"
  ) => {
    socketRef.current?.emit("update-question", { sessionCode, questionId, action });
  };

  if (loading) {
    return (
      <div className="dark stage min-h-screen">
        <LiveHeader homePath="/dashboard" showThemeToggle={false} />
        <PageLoader label="Loading your session..." />
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="dark stage min-h-screen">
        <LiveHeader homePath="/dashboard" showThemeToggle={false} />
        <MessageState
          tone="error"
          title="We couldn't open this session"
          description={error || "The session could not be loaded."}
        >
          <Button asChild>
            <Link to="/dashboard">Back to sessions</Link>
          </Button>
        </MessageState>
      </div>
    );
  }

  const opensAt = votingOpensAt(session);
  const graceSecondsLeft =
    opensAt === null ? 0 : Math.max(0, Math.ceil((opensAt - now) / 1000));
  const inGrace = isLive && graceSecondsLeft > 0;
  const elapsedSeconds =
    isLive && session.startedAt
      ? Math.max(0, (now - new Date(session.startedAt).getTime()) / 1000)
      : null;
  const participation =
    audience > 0 ? Math.min(100, Math.round((totalVotes / audience) * 100)) : null;

  // Trend: the server's samples plus the numbers on screen right now.
  const trendPoints = [
    ...timeline.map((point) => ({
      t: point.t,
      value: engagementPercent(point.positive, point.negative),
      detail: [
        `${point.positive} engaged · ${point.negative} losing`,
        `${point.audience} in the room`,
      ],
    })),
    ...(elapsedSeconds !== null &&
    timeline.length > 0 &&
    elapsedSeconds > timeline[timeline.length - 1].t
      ? [
          {
            t: Math.round(elapsedSeconds),
            value: engagement.percent,
            detail: [
              `${stats.positive} engaged · ${stats.negative} losing`,
              `${audience} in the room`,
            ],
          },
        ]
      : []),
  ];

  const finalEngagement = finalStats
    ? getEngagement(finalStats.positive, finalStats.negative).percent
    : null;

  // The live view is always dark: a bright screen in a dimmed room is the
  // last thing a speaker needs.
  return (
    <div className="dark stage min-h-screen">
      <LiveHeader
        homePath="/dashboard"
        title={session.title}
        showThemeToggle={false}
      >
        <StatusBadge status={session.status} />
        {elapsedSeconds !== null && (
          <span
            className="hidden text-sm font-semibold tabular-nums sm:inline"
            aria-label="Time since the session started"
          >
            {formatCountdown(elapsedSeconds)}
          </span>
        )}
        <Button asChild variant="ghost" size="sm">
          <Link to="/dashboard">Exit</Link>
        </Button>
      </LiveHeader>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        {!connected && session.status !== "completed" && (
          <p
            role="status"
            className="mb-6 flex items-center gap-2 border-l-2 border-warning pl-3 text-sm font-medium text-warning"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            Reconnecting to the live feed. Numbers may be out of date.
          </p>
        )}

        {/* ---------- Before the talk ---------- */}
        {session.status === "upcoming" && (
          <div>
            <p className="text-muted-foreground">
              Scheduled for {formatDateTime(session.scheduledFor)}
            </p>
            <h1 className="mt-1 text-4xl font-extrabold tracking-[-0.02em] sm:text-6xl">
              {session.title}
            </h1>

            <div className="mt-8 border-y py-8">
              <p className="mb-6 text-lg">
                Put this on your first slide so people can join.
              </p>
              <SessionShare sessionCode={session.sessionCode} size="stage" />
            </div>

            <div className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p
                  className="font-display text-2xl font-bold"
                  aria-live="polite"
                >
                  {audience === 0
                    ? "Nobody in the lobby yet"
                    : `${audience} ${audience === 1 ? "person" : "people"} waiting in the lobby`}
                </p>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  {session.gracePeriod > 0
                    ? `Voting opens ${session.gracePeriod} ${
                        session.gracePeriod === 1 ? "minute" : "minutes"
                      } after you start. Until then the audience sees a countdown.`
                    : "Voting opens as soon as you start."}
                </p>
              </div>
              <Button
                size="xl"
                onClick={handleStartSession}
                disabled={isStarting}
                className="sm:min-w-64"
              >
                {isStarting ? <Loader2 className="animate-spin" /> : <Play />}
                {isStarting ? "Starting..." : "Start session"}
              </Button>
            </div>
          </div>
        )}

        {/* ---------- During the talk ---------- */}
        {session.status === "active" && (
          <div>
            {isAlerting && (
              <div
                role="alert"
                className="mb-8 rounded-lg bg-losing-solid px-5 py-4 text-white"
              >
                <p className="font-display text-2xl font-bold sm:text-3xl">
                  You're losing the room
                </p>
                <p className="font-medium sm:text-lg">{engagement.hint}</p>
              </div>
            )}

            <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-12">
              {/* The one thing to look at */}
              <section className="relative" aria-live="polite">
                <ReactionFloaters items={floaters} />
                {inGrace ? (
                  <>
                    <h1 className="text-2xl font-bold sm:text-3xl">
                      Grace period. Voting opens in
                    </h1>
                    <p className="mt-4 font-display text-[6rem] font-extrabold leading-none tracking-tight tabular-nums sm:text-[11rem]">
                      {formatCountdown(graceSecondsLeft)}
                    </p>
                    <p className="mt-4 text-lg text-muted-foreground">
                      Find your rhythm. Nobody can vote yet.
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="mb-4 font-sans text-base font-medium tracking-normal text-muted-foreground">
                      Engagement right now
                    </h1>
                    <RoomReadout
                      size="stage"
                      positive={stats.positive}
                      negative={stats.negative}
                      showHint={!isAlerting}
                    />
                    <div className="mt-8 flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-sm text-muted-foreground">
                        Changed topic? Clear the votes and ask the room again.
                      </p>
                      <Button
                        variant="outline"
                        onClick={handlePulseCheck}
                        disabled={isPulsing || !connected}
                      >
                        {isPulsing && <Loader2 className="animate-spin" />}
                        Pulse check
                      </Button>
                    </div>
                  </>
                )}
              </section>

              <aside className="lg:border-l lg:pl-12">
                <dl className="grid grid-cols-2 gap-x-6 border-t lg:grid-cols-1">
                  <div className="border-b py-4">
                    <dt className="label">In the room</dt>
                    <dd className="mt-1 font-display text-6xl font-extrabold leading-none tabular-nums">
                      {audience}
                    </dd>
                    <dd className="mt-1.5 text-sm text-muted-foreground">
                      {audience === 1 ? "person connected" : "people connected"}
                    </dd>
                  </div>
                  <div className="border-b py-4">
                    <dt className="label">Votes</dt>
                    <dd className="mt-1 font-display text-6xl font-extrabold leading-none tabular-nums">
                      {totalVotes}
                    </dd>
                    <dd className="mt-1.5 text-sm text-muted-foreground">
                      {inGrace
                        ? "Voting is still locked"
                        : participation === null
                        ? "Waiting for the audience"
                        : `${participation}% of the room has voted`}
                    </dd>
                  </div>
                </dl>
                <div className="border-b py-4">
                  <ReactionTotals totals={reactionTotals} compact />
                </div>
              </aside>
            </div>

            {/* Trend since going live */}
            <section className="mt-10 border-t pt-6" aria-labelledby="trend-heading">
              <h2 id="trend-heading" className="text-lg font-bold">
                Engagement since you went live
              </h2>
              <TimeSeriesChart
                className="mt-3"
                points={trendPoints}
                label="Engagement"
                yMax={100}
                height={170}
                formatValue={(value) => `${Math.round(value)}%`}
                threshold={{ value: ALERT_THRESHOLD, label: `Alert line ${ALERT_THRESHOLD}%` }}
                markers={pulseChecks.map((t) => ({ t, label: "Pulse check" }))}
                emptyText="The trend appears once votes have been coming in for a little while."
              />
            </section>

            <div className="mt-10 border-t pt-6">
              <QuestionsPanel questions={questions} onUpdate={handleQuestionUpdate} />
            </div>

            <div className="mt-10 border-t pt-6">
              <FeedbackPanel feedback={feedback} />
            </div>

            {/* Code and QR for latecomers */}
            <section className="mt-10 border-y">
              <button
                type="button"
                onClick={() => setShowShare((open) => !open)}
                aria-expanded={showShare}
                aria-controls="share-panel"
                className="flex w-full items-center justify-between gap-4 py-5 text-left"
              >
                <span>
                  <span className="block font-display text-lg font-bold">
                    Let latecomers in
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Code{" "}
                    <span className="code-digits text-foreground">
                      {session.sessionCode}
                    </span>
                  </span>
                </span>
                <ChevronDown
                  className={cn("h-5 w-5 shrink-0", showShare && "rotate-180")}
                />
              </button>
              {showShare && (
                <div id="share-panel" className="pb-6">
                  <SessionShare sessionCode={session.sessionCode} />
                </div>
              )}
            </section>

            <div className="pt-8">
              <Button
                variant="outline"
                size="lg"
                className="border-losing text-losing hover:border-losing-solid hover:bg-losing-solid hover:text-white"
                onClick={() => setConfirmEnd(true)}
              >
                End session
              </Button>
            </div>
          </div>
        )}

        {/* ---------- After the talk ---------- */}
        {session.status === "completed" && (
          <div>
            <h1 className="text-4xl font-extrabold tracking-[-0.02em] sm:text-6xl">
              Session ended
            </h1>
            <p className="mt-3 max-w-prose text-muted-foreground">
              "{session.title}" has ended. The audience has been disconnected.
            </p>
            {finalStats && (
              <Figures
                className="mt-8"
                columns={3}
                items={[
                  {
                    label: "Final engagement",
                    value: finalEngagement === null ? "--" : `${finalEngagement}%`,
                  },
                  {
                    label: "Votes at the end",
                    value: finalStats.positive + finalStats.negative,
                  },
                  { label: "In the room", value: finalStats.audience },
                ]}
              />
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                size="lg"
                onClick={() => navigate(`/session/${session.sessionCode}/report`)}
              >
                View the report
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/dashboard">Back to sessions</Link>
              </Button>
            </div>
          </div>
        )}
      </main>

      <AlertDialog
        open={confirmEnd}
        onOpenChange={(open) => !isEnding && setConfirmEnd(open)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>End this session?</AlertDialogTitle>
            <AlertDialogDescription>
              Voting stops and everyone in the audience is disconnected. A
              session can't be restarted once it has ended.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isEnding}>Keep going</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isEnding}
              onClick={(event) => {
                event.preventDefault();
                handleEndSession();
              }}
            >
              {isEnding && <Loader2 className="animate-spin" />}
              End session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default SpeakerDashboard;
