import { ReactNode, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CircleAlert,
  Clock,
  Download,
  FileBarChart,
  Radio,
  Star,
  Table2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import TimeSeriesChart from "@/components/charts/TimeSeriesChart";
import FeedbackPanel from "@/components/live/FeedbackPanel";
import { ReactionTotals } from "@/components/live/ReactionStream";
import { MessageState, PageLoader } from "@/components/PageState";
import { apiFetch, errorMessage } from "@/lib/api";
import { formatCountdown, formatDateTime } from "@/lib/datetime";
import {
  ALERT_THRESHOLD,
  engagementPercent,
  FeedbackSummary,
  getEngagement,
  levelTextClass,
  SessionSummary,
  SessionWithReport,
  TimelinePoint,
} from "@/lib/session";
import { cn } from "@/lib/utils";

const percent = (value: number | null | undefined) =>
  value === null || value === undefined ? "--" : `${Math.round(value)}%`;

// Colour a score the same way the live gauge does.
const scoreClass = (value: number | null | undefined) =>
  value === null || value === undefined
    ? "text-muted-foreground"
    : levelTextClass[getEngagement(value, 100 - value).level];

const Kpi = ({
  label,
  value,
  detail,
  valueClass,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  valueClass?: string;
}) => (
  <div className="surface p-5">
    <p className="eyebrow">{label}</p>
    <p
      className={cn(
        "mt-2 font-display text-4xl font-extrabold leading-none tabular-nums",
        valueClass
      )}
    >
      {value}
    </p>
    {detail && <p className="mt-2 text-sm text-muted-foreground">{detail}</p>}
  </div>
);

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const downloadCsv = (session: SessionWithReport, timeline: TimelinePoint[]) => {
  const rows = [
    ["seconds", "time", "audience", "engaged", "losing_me", "engagement_percent"],
    ...timeline.map((point) => [
      point.t,
      formatCountdown(point.t),
      point.audience,
      point.positive,
      point.negative,
      engagementPercent(point.positive, point.negative) ?? "",
    ]),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `micdrop-${session.sessionCode}-timeline.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

// One sentence that says how the talk went.
const verdict = (summary: SessionSummary) => {
  if (summary.averageEngagement === null) {
    return "Nobody voted during this session, so there is no engagement score.";
  }
  const dips =
    summary.alertCount === 0
      ? "never dropped below the alert line"
      : `dropped below the alert line ${
          summary.alertCount === 1 ? "once" : `${summary.alertCount} times`
        }`;
  return `Engagement averaged ${summary.averageEngagement}% and ${dips}.`;
};

const SessionReport = () => {
  const { sessionCode = "" } = useParams<{ sessionCode: string }>();

  const [session, setSession] = useState<SessionWithReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiFetch<SessionWithReport>(`/api/sessions/${sessionCode}`)
      .then((data) => {
        if (!cancelled) setSession(data);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err, "Could not load the report."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionCode]);

  const summary = session?.summary;
  const timeline = useMemo(() => summary?.timeline ?? [], [summary]);

  const engagementPoints = useMemo(
    () =>
      timeline.map((point) => ({
        t: point.t,
        value: engagementPercent(point.positive, point.negative),
        detail: [
          `${point.positive} engaged · ${point.negative} losing`,
          `${point.audience} in the room`,
        ],
      })),
    [timeline]
  );
  const audiencePoints = useMemo(
    () => timeline.map((point) => ({ t: point.t, value: point.audience })),
    [timeline]
  );

  const feedback: FeedbackSummary | null = useMemo(() => {
    if (!summary) return null;
    return {
      ratings: summary.ratings ?? {},
      ratingCount: summary.ratingCount ?? 0,
      averageRating: summary.averageRating ?? null,
      issues: Object.fromEntries(
        (summary.issues ?? []).map((issue) => [issue.label, issue.count])
      ),
    };
  }, [summary]);

  if (loading) return <PageLoader label="Loading the report..." />;

  if (error || !session) {
    return (
      <MessageState
        tone="error"
        icon={<CircleAlert />}
        title="We couldn't open this report"
        description={error || "The session could not be loaded."}
      >
        <Button asChild>
          <Link to="/dashboard">Back to dashboard</Link>
        </Button>
      </MessageState>
    );
  }

  if (session.status !== "completed") {
    return (
      <MessageState
        icon={<FileBarChart />}
        title="The report comes after the talk"
        description={`"${session.title}" has not ended yet. Its report is written the moment you end the session.`}
      >
        <Button asChild>
          <Link to={`/session/${session.sessionCode}/dashboard`}>
            <Radio />
            Open the stage view
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/dashboard">Back to dashboard</Link>
        </Button>
      </MessageState>
    );
  }

  if (!summary) {
    return (
      <MessageState
        icon={<FileBarChart />}
        title="No report for this session"
        description="This session ended before reports were recorded, so there is nothing to show."
      >
        <Button asChild>
          <Link to="/dashboard">Back to dashboard</Link>
        </Button>
      </MessageState>
    );
  }

  const durationSeconds =
    session.startedAt && session.endedAt
      ? Math.max(
          0,
          (new Date(session.endedAt).getTime() -
            new Date(session.startedAt).getTime()) /
            1000
        )
      : null;
  const maxAudience = Math.max(1, summary.peakAudience, ...timeline.map((p) => p.audience));
  const voterShare =
    summary.peakAudience > 0
      ? Math.min(100, Math.round((summary.totalVoters / summary.peakAudience) * 100))
      : null;
  const questions = session.questions ?? [];
  const ratingRows = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: summary.ratings?.[String(stars)] ?? 0,
  }));
  const maxRating = Math.max(1, ...ratingRows.map((row) => row.count));

  return (
    <div className="spotlight min-h-[calc(100vh-4rem)]">
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="eyebrow">Session report</p>
            <h1 className="mt-1 break-words text-3xl font-extrabold sm:text-4xl">
              {session.title}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4" />
                {formatDateTime(session.startedAt ?? session.scheduledFor)}
              </span>
              {durationSeconds !== null && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4" />
                  Live for {formatCountdown(durationSeconds)}
                </span>
              )}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => downloadCsv(session, timeline)}
            disabled={timeline.length === 0}
          >
            <Download />
            Export timeline (CSV)
          </Button>
        </div>

        <p className="mt-6 max-w-3xl text-lg">{verdict(summary)}</p>

        <section
          className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3"
          aria-label="Headline numbers"
        >
          <Kpi
            label="Average engagement"
            value={percent(summary.averageEngagement)}
            valueClass={scoreClass(summary.averageEngagement)}
            detail="Mean of every sample with votes"
          />
          <Kpi
            label="Engagement at the end"
            value={percent(summary.finalEngagement)}
            valueClass={scoreClass(summary.finalEngagement)}
            detail={`${summary.finalPositive} engaged · ${summary.finalNegative} losing me`}
          />
          <Kpi
            label="Lowest point"
            value={percent(summary.lowestEngagement)}
            valueClass={scoreClass(summary.lowestEngagement)}
            detail={
              summary.alertCount === 0
                ? "The alert never fired"
                : `Alert fired ${summary.alertCount === 1 ? "once" : `${summary.alertCount} times`}`
            }
          />
          <Kpi
            label="Peak audience"
            value={summary.peakAudience}
            detail="Most people connected at once"
          />
          <Kpi
            label="People who voted"
            value={summary.totalVoters}
            detail={
              voterShare === null
                ? "Nobody joined"
                : `${voterShare}% of the peak audience`
            }
          />
          <Kpi
            label="Average rating"
            value={
              summary.averageRating === null ? "--" : summary.averageRating.toFixed(1)
            }
            detail={
              summary.ratingCount === 0
                ? "No ratings given"
                : `From ${summary.ratingCount} ${summary.ratingCount === 1 ? "rating" : "ratings"}, out of 5`
            }
          />
        </section>

        {/* Engagement over time */}
        <section className="surface mt-6 p-5 sm:p-6" aria-labelledby="engagement-chart">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="engagement-chart" className="text-xl font-bold">
                Engagement over the session
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Share of "Engaged" votes among the people voting at each moment.
                Gaps mean nobody had a vote in.
                {summary.pulseChecks.length > 0 &&
                  " Dotted vertical lines are pulse checks, where the votes were cleared."}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowTable((open) => !open)}
              aria-expanded={showTable}
              aria-controls="timeline-table"
            >
              <Table2 />
              {showTable ? "Hide data table" : "Show data table"}
            </Button>
          </div>
          <TimeSeriesChart
            className="mt-4"
            points={engagementPoints}
            label="Engagement"
            yMax={100}
            height={260}
            formatValue={(value) => `${Math.round(value)}%`}
            threshold={{ value: ALERT_THRESHOLD, label: `Alert line ${ALERT_THRESHOLD}%` }}
            markers={summary.pulseChecks.map((t) => ({ t, label: "Pulse check" }))}
            emptyText="Not enough votes were recorded to draw a trend."
          />

          {showTable && (
            <div
              id="timeline-table"
              className="mt-4 max-h-80 overflow-auto rounded-xl border"
            >
              <table className="w-full text-left text-sm tabular-nums">
                <thead className="sticky top-0 bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Time</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">In the room</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Engaged</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Losing me</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Engagement</th>
                  </tr>
                </thead>
                <tbody>
                  {timeline.map((point, index) => (
                    <tr key={`${point.t}-${index}`} className="border-t">
                      <td className="px-3 py-1.5">{formatCountdown(point.t)}</td>
                      <td className="px-3 py-1.5 text-right">{point.audience}</td>
                      <td className="px-3 py-1.5 text-right">{point.positive}</td>
                      <td className="px-3 py-1.5 text-right">{point.negative}</td>
                      <td className="px-3 py-1.5 text-right">
                        {percent(engagementPercent(point.positive, point.negative))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Audience over time: its own chart, its own scale */}
        <section className="surface mt-6 p-5 sm:p-6" aria-labelledby="audience-chart">
          <h2 id="audience-chart" className="text-xl font-bold">
            People in the room
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Audience members connected at each moment.
          </p>
          <TimeSeriesChart
            className="mt-4"
            points={audiencePoints}
            label="People"
            yMax={maxAudience}
            height={180}
            formatValue={(value) => String(Math.round(value))}
            emptyText="No audience data was recorded."
          />
        </section>

        <h2 className="mb-3 mt-8 text-xl font-bold">What the audience told you</h2>
        <FeedbackPanel feedback={feedback} />

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <section className="surface p-5" aria-labelledby="rating-dist">
            <h3 id="rating-dist" className="eyebrow">
              Rating breakdown
            </h3>
            {summary.ratingCount === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">No ratings were given.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {ratingRows.map(({ stars, count }) => (
                  <li key={stars} className="flex items-center gap-3">
                    <span className="inline-flex w-10 shrink-0 items-center gap-1 text-sm font-medium tabular-nums">
                      {stars}
                      <Star className="h-3.5 w-3.5 fill-warning text-warning" aria-hidden="true" />
                      <span className="sr-only">stars</span>
                    </span>
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${(count / maxRating) * 100}%` }}
                      />
                    </div>
                    <span className="w-6 text-right text-sm font-semibold tabular-nums">
                      {count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <ReactionTotals totals={summary.reactions ?? {}} />
        </div>

        <section className="surface mt-4 p-5" aria-labelledby="report-questions">
          <div className="flex items-baseline justify-between gap-3">
            <h3 id="report-questions" className="eyebrow">
              Questions from the room
            </h3>
            <p className="text-sm text-muted-foreground">
              {questions.length} asked · {questions.filter((q) => q.answered).length} answered
            </p>
          </div>
          {questions.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              No questions were asked.
            </p>
          ) : (
            <ul className="mt-4 divide-y">
              {questions.map((question, index) => (
                <li key={index} className="flex items-start gap-3 py-3">
                  <span className="w-12 shrink-0 rounded-lg bg-primary/15 py-1 text-center font-display text-lg font-bold tabular-nums text-primary">
                    {question.votes}
                    <span className="sr-only"> upvotes</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-medium">{question.text}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {typeof question.askedAt === "number" &&
                        `Asked ${formatCountdown(question.askedAt)} in · `}
                      {question.answered ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-engaged">
                          <Check className="h-3 w-3" /> Answered
                        </span>
                      ) : (
                        "Not answered during the session"
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
};

export default SessionReport;
