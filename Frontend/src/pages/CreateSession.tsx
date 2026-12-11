import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import SessionFields from "@/components/SessionFields";
import {
  emptySessionForm,
  isSessionFormComplete,
  SessionFormValues,
} from "@/lib/session-form";
import SessionShare from "@/components/SessionShare";
import { apiFetch, errorMessage } from "@/lib/api";
import { combineDateAndTime, formatDateTime } from "@/lib/datetime";
import type { Session } from "@/lib/session";

const NEXT_STEPS = [
  "You get a 6-digit code and a QR code for your first slide.",
  "The audience joins on their phones and waits in a lobby.",
  "You press Start when you begin talking.",
  "After the grace period, voting opens and your gauge comes alive.",
];

const CreateSession = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [values, setValues] = useState<SessionFormValues>(emptySessionForm);
  const [isCreating, setIsCreating] = useState(false);
  const [created, setCreated] = useState<Session | null>(null);

  const handleCreateSession = async (event: FormEvent) => {
    event.preventDefault();
    if (!isSessionFormComplete(values)) return;

    setIsCreating(true);
    try {
      const session = await apiFetch<Session>("/api/sessions", {
        method: "POST",
        body: {
          title: values.title.trim(),
          scheduledFor: combineDateAndTime(values.date, values.time).toISOString(),
          gracePeriod: Number(values.gracePeriod),
        },
      });
      setCreated(session);
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Could not create the session",
        description: errorMessage(error),
      });
    } finally {
      setIsCreating(false);
    }
  };

  if (created) {
    return (
      <div className="spotlight min-h-[calc(100vh-4rem)]">
        <main className="mx-auto max-w-2xl px-6 py-10 sm:py-16">
          <div className="surface animate-rise p-6 text-center sm:p-10">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-engaged/15 text-engaged">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-3xl font-extrabold">Your session is ready</h1>
            <p className="mt-2 text-muted-foreground">
              "{created.title}" · {formatDateTime(created.scheduledFor)} ·{" "}
              {created.gracePeriod} min grace period
            </p>

            <div className="my-8 rounded-2xl border bg-muted/40 p-6">
              <SessionShare sessionCode={created.sessionCode} />
            </div>

            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Button
                variant="hero"
                size="lg"
                onClick={() => navigate(`/session/${created.sessionCode}/dashboard`)}
              >
                <Radio />
                Open the stage view
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/dashboard">Back to dashboard</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Nothing goes live until you press Start in the stage view.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="spotlight min-h-[calc(100vh-4rem)]">
      <main className="mx-auto max-w-5xl px-6 py-8 sm:py-12">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <form onSubmit={handleCreateSession} className="surface p-6 sm:p-8">
            <h1 className="text-3xl font-extrabold">New session</h1>
            <p className="mb-8 mt-2 text-muted-foreground">
              Set it up now, go live when you step on stage.
            </p>

            <SessionFields values={values} onChange={setValues} idPrefix="create" />

            <Button
              type="submit"
              size="lg"
              className="mt-8 w-full"
              disabled={!isSessionFormComplete(values) || isCreating}
            >
              {isCreating && <Loader2 className="animate-spin" />}
              {isCreating ? "Creating session..." : "Create session"}
            </Button>
          </form>

          <aside className="lg:pt-8">
            <p className="eyebrow">What happens next</p>
            <ol className="mt-4 space-y-4">
              {NEXT_STEPS.map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/15 text-sm font-bold text-primary">
                    {index + 1}
                  </span>
                  <span className="pt-0.5 text-muted-foreground">{step}</span>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default CreateSession;
