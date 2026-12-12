import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import SessionFields from "@/components/SessionFields";
import {
  emptySessionForm,
  isSessionFormComplete,
  SessionFormValues,
} from "@/lib/session-form";
import Figures from "@/components/Figures";
import StatusBadge from "@/components/StatusBadge";
import { MessageState } from "@/components/PageState";
import { useAuth } from "@/context/AuthContext";
import { ApiError, apiFetch, errorMessage } from "@/lib/api";
import {
  combineDateAndTime,
  formatDateTime,
  toDateInputValue,
  toTimeInputValue,
} from "@/lib/datetime";
import {
  getEngagement,
  levelTextClass,
  SessionStatus,
  SessionWithReport as Session,
} from "@/lib/session";

type Filter = "all" | SessionStatus;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Live" },
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Completed" },
];

// Live sessions first, then upcoming (soonest first), then finished ones.
const STATUS_ORDER: Record<SessionStatus, number> = {
  active: 0,
  upcoming: 1,
  completed: 2,
};

const sortSessions = (sessions: Session[]) =>
  [...sessions].sort((a, b) => {
    if (a.status !== b.status) {
      return STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    }
    const timeA = new Date(a.scheduledFor).getTime();
    const timeB = new Date(b.scheduledFor).getTime();
    return a.status === "upcoming" ? timeA - timeB : timeB - timeA;
  });

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { authState } = useAuth();

  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const [editing, setEditing] = useState<Session | null>(null);
  const [editValues, setEditValues] = useState<SessionFormValues>(emptySessionForm);
  const [isSaving, setIsSaving] = useState(false);

  const [deleting, setDeleting] = useState<Session | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setSessions(await apiFetch<Session[]>("/api/sessions"));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        navigate("/auth/login");
        return;
      }
      setLoadError(errorMessage(error, "Could not load your sessions."));
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const counts = useMemo(
    () => ({
      all: sessions.length,
      active: sessions.filter((s) => s.status === "active").length,
      upcoming: sessions.filter((s) => s.status === "upcoming").length,
      completed: sessions.filter((s) => s.status === "completed").length,
    }),
    [sessions]
  );

  // Across every finished session that has a report.
  const totals = useMemo(() => {
    const scores = sessions
      .map((s) => s.summary?.averageEngagement)
      .filter((value): value is number => typeof value === "number");
    return {
      averageEngagement: scores.length
        ? Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length)
        : null,
      peopleReached: sessions.reduce(
        (sum, s) => sum + (s.summary?.peakAudience ?? 0),
        0
      ),
    };
  }, [sessions]);

  const visibleSessions = useMemo(
    () =>
      sortSessions(
        filter === "all" ? sessions : sessions.filter((s) => s.status === filter)
      ),
    [sessions, filter]
  );

  const openEdit = (session: Session) => {
    const date = new Date(session.scheduledFor);
    setEditValues({
      title: session.title,
      date: toDateInputValue(date),
      time: toTimeInputValue(date),
      gracePeriod: String(session.gracePeriod ?? 5),
    });
    setEditing(session);
  };

  const handleUpdate = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing || !isSessionFormComplete(editValues)) return;
    setIsSaving(true);
    try {
      const updated = await apiFetch<Session>(`/api/sessions/${editing._id}`, {
        method: "PUT",
        body: {
          title: editValues.title.trim(),
          scheduledFor: combineDateAndTime(
            editValues.date,
            editValues.time
          ).toISOString(),
          gracePeriod: Number(editValues.gracePeriod),
        },
      });
      setSessions((current) =>
        current.map((s) => (s._id === updated._id ? updated : s))
      );
      setEditing(null);
      toast({ title: "Session updated" });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Could not update the session",
        description: errorMessage(error),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/api/sessions/${deleting._id}`, { method: "DELETE" });
      setSessions((current) => current.filter((s) => s._id !== deleting._id));
      toast({ title: "Session deleted" });
      setDeleting(null);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Could not delete the session",
        description: errorMessage(error),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const username = authState.user?.username;

  // Column layout of the session table (large screens only).
  const columns =
    "lg:grid lg:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_11rem_15rem] lg:items-center lg:gap-4";

  return (
    <div>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-4xl font-extrabold tracking-[-0.02em] sm:text-5xl">
              Sessions
            </h1>
            {username && (
              <p className="mt-2 text-muted-foreground">
                Signed in as {username}
              </p>
            )}
          </div>
          <Button asChild size="lg">
            <Link to="/create-session">
              <Plus />
              New session
            </Link>
          </Button>
        </div>

        <Figures
          className="mt-8"
          aria-label="Session totals"
          items={[
            { label: "Total sessions", value: counts.all },
            { label: "Live now", value: counts.active },
            {
              label: "Avg engagement",
              value:
                totals.averageEngagement === null
                  ? "--"
                  : `${totals.averageEngagement}%`,
              valueClass:
                totals.averageEngagement === null
                  ? "text-muted-foreground"
                  : levelTextClass[
                      getEngagement(
                        totals.averageEngagement,
                        100 - totals.averageEngagement
                      ).level
                    ],
            },
            { label: "People reached", value: totals.peopleReached },
          ]}
        />

        <section className="mt-10" aria-labelledby="sessions-heading">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 id="sessions-heading" className="text-2xl font-bold">
              Your sessions
            </h2>
            <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
              <TabsList className="h-auto gap-5 rounded-none bg-transparent p-0">
                {FILTERS.map(({ value, label }) => (
                  <TabsTrigger
                    key={value}
                    value={value}
                    className="rounded-none border-b-2 border-transparent px-0 pb-1.5 pt-0 text-sm font-medium data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none"
                  >
                    {label}
                    <span className="ml-1.5 tabular-nums text-muted-foreground">
                      {counts[value]}
                    </span>
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          <div className="mt-4 border-t border-foreground">
            {loading ? (
              Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="border-b py-4">
                  <Skeleton className="h-10 w-full rounded-md" />
                </div>
              ))
            ) : loadError ? (
              <MessageState
                tone="error"
                className="mx-0 px-0 py-10"
                title="Couldn't load your sessions"
                description={loadError}
              >
                <Button variant="outline" onClick={loadSessions}>
                  <RefreshCw />
                  Try again
                </Button>
              </MessageState>
            ) : sessions.length === 0 ? (
              <MessageState
                className="mx-0 px-0 py-10"
                title="No sessions yet"
                description="Create your first session and you'll have a code to share in under a minute."
              >
                <Button asChild>
                  <Link to="/create-session">
                    <Plus />
                    Create a session
                  </Link>
                </Button>
              </MessageState>
            ) : visibleSessions.length === 0 ? (
              <p className="border-b py-10 text-muted-foreground">
                No {FILTERS.find((f) => f.value === filter)?.label.toLowerCase()}{" "}
                sessions.
              </p>
            ) : (
              <>
                <div
                  className={`hidden border-b py-2 text-sm text-muted-foreground ${columns}`}
                  aria-hidden="true"
                >
                  <span>Session</span>
                  <span>Status</span>
                  <span>Code</span>
                  <span>Result</span>
                  <span />
                </div>
                <ul>
                  {visibleSessions.map((session) => (
                    <li
                      key={session._id}
                      className={`border-b py-4 ${columns}`}
                    >
                      <div className="min-w-0">
                        <h3 className="truncate font-sans text-base font-semibold tracking-normal">
                          {session.title}
                        </h3>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                          {formatDateTime(session.scheduledFor)} ·{" "}
                          {session.gracePeriod} min grace
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 lg:contents">
                        <StatusBadge status={session.status} />
                        <p>
                          <span className="sr-only">Code </span>
                          <span className="code-digits text-lg">
                            {session.sessionCode}
                          </span>
                        </p>
                        <p className="text-sm tabular-nums">
                          {typeof session.summary?.averageEngagement === "number" ? (
                            <>
                              <span className="font-semibold">
                                {session.summary.averageEngagement}%
                              </span>{" "}
                              <span className="text-muted-foreground">
                                avg · {session.summary.peakAudience} at peak
                              </span>
                            </>
                          ) : (
                            <span className="text-muted-foreground">
                              {session.status === "completed"
                                ? "No report"
                                : "Not finished"}
                            </span>
                          )}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center gap-1 lg:mt-0 lg:justify-end">
                        {session.status !== "completed" && (
                          <Button
                            variant={session.status === "active" ? "default" : "outline"}
                            size="sm"
                            onClick={() =>
                              navigate(`/session/${session.sessionCode}/dashboard`)
                            }
                          >
                            {session.status === "active" ? "Open live view" : "Open stage"}
                          </Button>
                        )}
                        {session.status === "completed" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              navigate(`/session/${session.sessionCode}/report`)
                            }
                          >
                            View report
                          </Button>
                        )}
                        {session.status === "upcoming" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9"
                            onClick={() => openEdit(session)}
                            aria-label={`Edit ${session.title}`}
                          >
                            <Pencil />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-9 w-9 text-muted-foreground hover:text-losing"
                          onClick={() => setDeleting(session)}
                          aria-label={`Delete ${session.title}`}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>
      </main>

      {/* Edit */}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <form onSubmit={handleUpdate} noValidate>
            <DialogHeader>
              <DialogTitle>Edit session</DialogTitle>
              <DialogDescription>
                You can change a session until you start it.
              </DialogDescription>
            </DialogHeader>
            <div className="py-5">
              <SessionFields
                values={editValues}
                onChange={setEditValues}
                idPrefix="edit"
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!isSessionFormComplete(editValues) || isSaving}
              >
                {isSaving && <Loader2 className="animate-spin" />}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <AlertDialog
        open={!!deleting}
        onOpenChange={(open) => !open && !isDeleting && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this session?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleting?.title}" and its code {deleting?.sessionCode} will be
              removed for good.
              {deleting?.status === "active" &&
                " It is live right now: everyone in the audience will be disconnected."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isDeleting}
              onClick={(event) => {
                event.preventDefault();
                handleDelete();
              }}
            >
              {isDeleting && <Loader2 className="animate-spin" />}
              Delete session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Dashboard;
