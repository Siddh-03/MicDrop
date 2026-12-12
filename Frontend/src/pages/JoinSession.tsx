import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { apiFetch, errorMessage } from "@/lib/api";
import { PublicSession, SESSION_CODE_LENGTH } from "@/lib/session";

const digitsOnly = (value: string) =>
  value.replace(/\D/g, "").slice(0, SESSION_CODE_LENGTH);

const JoinSession = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  // The QR code shown by the speaker links to /join?code=123456
  const codeFromLink = digitsOnly(searchParams.get("code") || "");

  const [sessionCode, setSessionCode] = useState(codeFromLink);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoJoined = useRef(false);

  const join = useCallback(
    async (code: string) => {
      if (code.length < SESSION_CODE_LENGTH) return;
      setIsLoading(true);
      setError(null);
      try {
        // Sessions that have not started yet can be joined too: the voting
        // page keeps the audience in a waiting room until the speaker goes live.
        const session = await apiFetch<PublicSession>(
          `/api/sessions/public/${code}`
        );
        if (session.status === "completed") {
          setError("This session has already ended.");
          return;
        }
        navigate(`/session/${code}/voting`);
      } catch (err) {
        setError(
          errorMessage(err) === "Session not found."
            ? "We can't find a session with that code. Check the screen and try again."
            : errorMessage(err, "Could not join the session.")
        );
      } finally {
        setIsLoading(false);
      }
    },
    [navigate]
  );

  // Arriving from a QR code: go straight in.
  useEffect(() => {
    if (codeFromLink.length === SESSION_CODE_LENGTH && !autoJoined.current) {
      autoJoined.current = true;
      join(codeFromLink);
    }
  }, [codeFromLink, join]);

  const handleChange = (value: string) => {
    const code = digitsOnly(value);
    setSessionCode(code);
    setError(null);
    // Join as soon as the last digit is typed.
    if (code.length === SESSION_CODE_LENGTH) join(code);
  };

  return (
    <main className="mx-auto max-w-xl px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-4xl font-extrabold tracking-[-0.02em] sm:text-6xl">
        Enter the code
      </h1>
      <p className="mt-3 text-lg text-muted-foreground">
        It's the 6-digit number on the speaker's screen.
      </p>

      <form
        className="mt-8"
        onSubmit={(e) => {
          e.preventDefault();
          join(sessionCode);
        }}
      >
        <InputOTP
          maxLength={SESSION_CODE_LENGTH}
          value={sessionCode}
          onChange={handleChange}
          inputMode="numeric"
          pattern="[0-9]*"
          autoFocus
          disabled={isLoading}
          aria-label="Session code"
          aria-invalid={!!error}
          aria-describedby={error ? "join-error" : undefined}
        >
          <InputOTPGroup className="gap-1.5 sm:gap-2">
            {Array.from({ length: SESSION_CODE_LENGTH }).map((_, index) => (
              <InputOTPSlot
                key={index}
                index={index}
                className="h-14 w-11 rounded-lg border border-input font-display text-2xl font-bold tabular-nums first:rounded-l-lg first:border-l last:rounded-r-lg sm:h-[4.5rem] sm:w-16 sm:text-4xl"
              />
            ))}
          </InputOTPGroup>
        </InputOTP>

        {error && (
          <p
            id="join-error"
            role="alert"
            className="mt-4 flex items-start gap-2 border-l-2 border-losing pl-3 text-sm font-medium text-losing"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <Button
          type="submit"
          size="xl"
          className="mt-6 w-full sm:w-auto sm:min-w-56"
          disabled={sessionCode.length < SESSION_CODE_LENGTH || isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="animate-spin" /> Joining...
            </>
          ) : (
            "Join session"
          )}
        </Button>
      </form>

      <div className="mt-12 border-t pt-6">
        <h2 className="text-lg font-bold">What happens next</h2>
        <ul className="mt-3 space-y-2 text-muted-foreground">
          <li>You get two buttons: Engaged and Losing me.</li>
          <li>Tap whichever is true right now. Change it whenever you like.</li>
          <li>No account, no name. The speaker only sees totals.</li>
        </ul>
        <p className="mt-6 text-sm text-muted-foreground">
          Giving the talk yourself?{" "}
          <Link to="/auth/signup" className="link">
            Host a session
          </Link>
        </p>
      </div>
    </main>
  );
};

export default JoinSession;
