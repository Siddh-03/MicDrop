import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2 } from "lucide-react";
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
      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
        <h1 className="text-4xl font-extrabold tracking-[-0.02em] sm:text-5xl">
          Your session is ready
        </h1>
        <p className="mt-3 text-muted-foreground">
          "{created.title}" · {formatDateTime(created.scheduledFor)} ·{" "}
          {created.gracePeriod} min grace period
        </p>

        <div className="my-8 border-y py-8">
          <SessionShare sessionCode={created.sessionCode} />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            size="lg"
            onClick={() => navigate(`/session/${created.sessionCode}/dashboard`)}
          >
            Open the stage view
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/dashboard">Back to sessions</Link>
          </Button>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Nothing goes live until you press Start in the stage view.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-8 sm:px-6 sm:py-12">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Sessions
      </Link>

      <form onSubmit={handleCreateSession} className="mt-6">
        <h1 className="text-4xl font-extrabold tracking-[-0.02em] sm:text-5xl">
          New session
        </h1>
        <p className="mb-8 mt-3 text-muted-foreground">
          Set it up now, go live when you step on stage.
        </p>

        <SessionFields values={values} onChange={setValues} idPrefix="create" />

        <Button
          type="submit"
          size="lg"
          className="mt-8 w-full sm:w-auto sm:min-w-56"
          disabled={!isSessionFormComplete(values) || isCreating}
        >
          {isCreating && <Loader2 className="animate-spin" />}
          {isCreating ? "Creating session..." : "Create session"}
        </Button>
      </form>

      <section className="mt-12 border-t pt-6" aria-labelledby="next-steps">
        <h2 id="next-steps" className="text-lg font-bold">
          What happens next
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-muted-foreground marker:font-semibold marker:text-foreground">
          {NEXT_STEPS.map((step) => (
            <li key={step} className="pl-1">
              {step}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
};

export default CreateSession;
