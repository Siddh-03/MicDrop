import { ReactNode, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { io, Socket } from "socket.io-client";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarDays,
  ChevronDown,
  CircleAlert,
  Flag,
  Loader2,
  LogOut,
  Play,
  Square,
  ThumbsDown,
  ThumbsUp,
  Timer,
  Users,
  WifiOff,
} from "lucide-react";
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
import EngagementGauge from "@/components/EngagementGauge";
import LiveHeader from "@/components/LiveHeader";
import SessionShare from "@/components/SessionShare";
import StatusBadge from "@/components/StatusBadge";
import FeedbackPanel from "@/components/live/FeedbackPanel";
import QuestionsPanel from "@/components/live/QuestionsPanel";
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
  levelTextClass,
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

const StatTile = ({
  icon,
  label,
  value,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  detail?: string;
}) => (
  <div className="surface p-5">
    <p className="eyebrow flex items-center gap-2 [&_svg]:h-4 [&_svg]:w-4">
      {icon}
      {label}
    </p>
    <p className="mt-2 font-display text-5xl font-extrabold leading-none tabular-nums">
      {value}
    </p>
    {detail && <p className="mt-2 text-sm text-muted-foreground">{detail}</p>}
  </div>
);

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
      <>
        <LiveHeader homePath="/dashboard" />
        <PageLoader label="Loading your session..." />
      </>
    );
  }

  if (error || !session) {
    return (
      <>
        <LiveHeader homePath="/dashboard" />
        <MessageState
          tone="error"
          icon={<CircleAlert />}
          title="We couldn't open this session"
          description={error || "The session could not be loaded."}
        >
          <Button asChild>
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </MessageState>
      </>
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

  return (
    <div className="spotlight min-h-screen bg-background">
      <LiveHeader homePath="/dashboard" title={session.title}>
        <StatusBadge status={session.status} />
        {elapsedSeconds !== null && (
          <span
            className="hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums sm:inline-flex"
            aria-label="Time since the session started"
          >
            <Timer className="h-3.5 w-3.5" />
            {formatCountdown(elapsedSeconds)}
          </span>
        )}
        <Button asChild variant="ghost" size="sm">
          <Link to="/dashboard">
            <LogOut />
            <span className="hidden sm:inline">Exit</span>
          </Link>
        </Button>
      </LiveHeader>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        {!connected && session.status !== "completed" && (
          <p
            role="status"
            className="mb-6 flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm font-medium text-warning"
          >
            <WifiOff className="h-4 w-4 shrink-0" />
            Reconnecting to the live feed. Numbers may be out of date.
          </p>
        )}

        {/* ---------- Before the talk ---------- */}
        {session.status === "upcoming" && (
          <div className="animate-rise text-center">
            <p className="eyebrow">Ready when you are</p>
            <h1 className="mt-2 text-4xl font-extrabold sm:text-5xl">
              {session.title}
            </h1>
            <p className="mt-3 inline-flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="h-4 w-4" />
              Scheduled for {formatDateTime(session.scheduledFor)}
            </p>

            <div className="surface mt-8 p-6 sm:p-10">
              <p className="mb-6 text-lg font-medium">
                Put this on your first slide so people can join.
              </p>
              <SessionShare sessionCode={session.sessionCode} size="stage" />
            </div>

            <div className="mt-8 flex flex-col items-center gap-4">
              <p
                className="inline-flex items-center gap-2 text-lg font-medium"
                aria-live="polite"
              >
                <Users className="h-5 w-5 text-primary" />
                {audience === 0
                  ? "Nobody in the lobby yet"
                  : `${audience} ${audience === 1 ? "person" : "people"} waiting in the lobby`}
              </p>
              <Button
                variant="hero"
                size="xl"
                onClick={handleStartSession}
                disabled={isStarting}
                className="min-w-64"
              >
                {isStarting ? <Loader2 className="animate-spin" /> : <Play />}
                {isStarting ? "Starting..." : "Start session"}
              </Button>
              <p className="max-w-md text-sm text-muted-foreground">
                {session.gracePeriod > 0
                  ? `Voting opens ${session.gracePeriod} ${
                      session.gracePeriod === 1 ? "minute" : "minutes"
                    } after you start. Until then the audience sees a countdown.`
                  : "Voting opens as soon as you start."}
              </p>
            </div>
          </div>
        )}

        {/* ---------- During the talk ---------- */}
        {session.status === "active" && (
          <div className="space-y-4 sm:space-y-6">
            {isAlerting && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-2xl border-2 border-losing bg-losing/10 p-4 animate-alert-flash sm:p-5"
              >
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-losing" />
                <div>
                  <p className="font-display text-xl font-bold text-losing">
                    You're losing the room
                  </p>
                  <p className="text-sm sm:text-base">{engagement.hint}</p>
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:gap-6 lg:grid-cols-[1.5fr_1fr]">
              {/* The one thing to look at */}
              <section
                className={cn(
                  "surface relative flex flex-col justify-center p-6 text-center sm:p-8",
                  isAlerting && "border-losing/60"
                )}
                aria-live="polite"
              >
                <ReactionFloaters items={floaters} />
                {inGrace ? (
                  <>
                    <p className="eyebrow">Grace period</p>
                    <p className="mt-4 font-display text-7xl font-extrabold tabular-nums text-primary sm:text-8xl">
                      {formatCountdown(graceSecondsLeft)}
                    </p>
                    <p className="mt-4 font-display text-2xl font-semibold">
                      Voting opens soon
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      Find your rhythm. Nobody can vote yet.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="eyebrow">Engagement right now</p>
                    <EngagementGauge engagement={engagement} className="mt-4" />
                    <p
                      className={cn(
                        "mt-4 font-display text-2xl font-bold sm:text-3xl",
                        levelTextClass[engagement.level]
                      )}
                    >
                      {engagement.label}
                    </p>
                    {!isAlerting && (
                      <p className="mt-1 text-muted-foreground">
                        {engagement.hint}
                      </p>
                    )}

                    <div className="mt-6">
                      <div
                        className="flex h-4 overflow-hidden rounded-full bg-muted"
                        aria-hidden="true"
                      >
                        {totalVotes > 0 && (
                          <>
                            <div
                              className="bg-engaged transition-all duration-700"
                              style={{ width: `${(stats.positive / totalVotes) * 100}%` }}
                            />
                            <div
                              className="bg-losing transition-all duration-700"
                              style={{ width: `${(stats.negative / totalVotes) * 100}%` }}
                            />
                          </>
                        )}
                      </div>
                      <div className="mt-3 flex justify-between gap-4 text-left">
                        <p className="inline-flex items-center gap-2 font-semibold text-engaged">
                          <ThumbsUp className="h-5 w-5" />
                          <span className="font-display text-2xl tabular-nums">
                            {stats.positive}
                          </span>
                          Engaged
                        </p>
                        <p className="inline-flex items-center gap-2 font-semibold text-losing">
                          Losing me
                          <span className="font-display text-2xl tabular-nums">
                            {stats.negative}
                          </span>
                          <ThumbsDown className="h-5 w-5" />
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-col items-center gap-2 border-t pt-5 sm:flex-row sm:justify-between sm:text-left">
                      <p className="text-sm text-muted-foreground">
                        Changed topic? Clear the votes and ask the room again.
                      </p>
                      <Button
                        variant="outline"
                        onClick={handlePulseCheck}
                        disabled={isPulsing || !connected}
                      >
                        {isPulsing ? <Loader2 className="animate-spin" /> : <Activity />}
                        Pulse check
                      </Button>
                    </div>
                  </>
                )}
              </section>

              <div className="grid grid-cols-2 content-start gap-4 sm:gap-6 lg:grid-cols-1">
                <StatTile
                  icon={<Users />}
                  label="In the room"
                  value={audience}
                  detail={audience === 1 ? "person connected" : "people connected"}
                />
                <StatTile
                  icon={<Flag />}
                  label="Votes"
                  value={totalVotes}
                  detail={
                    inGrace
                      ? "Voting is still locked"
                      : participation === null
                      ? "Waiting for the audience"
                      : `${participation}% of the room has voted`
                  }
                />
                <div className="col-span-2 lg:col-span-1">
                  <ReactionTotals totals={reactionTotals} />
                </div>
              </div>
            </div>

            {/* Trend since going live */}
            <section className="surface p-5" aria-labelledby="trend-heading">
              <h3 id="trend-heading" className="eyebrow">
                Engagement since you went live
              </h3>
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

            <QuestionsPanel questions={questions} onUpdate={handleQuestionUpdate} />

            <FeedbackPanel feedback={feedback} />

            {/* Code and QR for latecomers */}
            <section className="surface">
              <button
                type="button"
                onClick={() => setShowShare((open) => !open)}
                aria-expanded={showShare}
                aria-controls="share-panel"
                className="flex w-full items-center justify-between gap-4 rounded-2xl p-5 text-left"
              >
                <span>
                  <span className="block font-display text-lg font-semibold">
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
                  className={cn(
                    "h-5 w-5 shrink-0 transition-transform",
                    showShare && "rotate-180"
                  )}
                />
              </button>
              {showShare && (
                <div id="share-panel" className="border-t p-6">
                  <SessionShare sessionCode={session.sessionCode} />
                </div>
              )}
            </section>

            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                size="lg"
                className="border-losing/50 text-losing hover:bg-losing/10 hover:text-losing"
                onClick={() => setConfirmEnd(true)}
              >
                <Square />
                End session
              </Button>
            </div>
          </div>
        )}

        {/* ---------- After the talk ---------- */}
        {session.status === "completed" && (
          <div className="surface animate-rise">
            <MessageState
              icon={<Flag />}
              title="Session completed"
              description={`"${session.title}" has ended. The audience has been disconnected.`}
            >
              {finalStats && (
                <dl className="grid w-full grid-cols-3 gap-3 text-center">
                  {[
                    {
                      label: "Final engagement",
                      value:
                        getEngagement(finalStats.positive, finalStats.negative)
                          .percent === null
                          ? "--"
                          : `${getEngagement(finalStats.positive, finalStats.negative).percent}%`,
                    },
                    {
                      label: "Votes at the end",
                      value: finalStats.positive + finalStats.negative,
                    },
                    { label: "In the room", value: finalStats.audience },
                  ].map((item) => (
                    <div key={item.label} className="rounded-xl bg-muted/60 p-3">
                      <dd className="font-display text-3xl font-extrabold tabular-nums">
                        {item.value}
                      </dd>
                      <dt className="mt-1 text-xs text-muted-foreground">
                        {item.label}
                      </dt>
                    </div>
                  ))}
                </dl>
              )}
              <Button
                onClick={() => navigate(`/session/${session.sessionCode}/report`)}
              >
                <BarChart3 />
                View the report
              </Button>
              <Button asChild variant="outline">
                <Link to="/dashboard">Back to dashboard</Link>
              </Button>
            </MessageState>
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
