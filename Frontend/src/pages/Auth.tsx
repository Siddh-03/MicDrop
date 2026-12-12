import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, errorMessage } from "@/lib/api";

const MIN_PASSWORD_LENGTH = 6;

type Mode = "login" | "signup";

interface PasswordFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hint?: string;
}

const PasswordField = ({
  id,
  value,
  onChange,
  autoComplete,
  hint,
}: PasswordFieldProps) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Password</Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          minLength={hint ? MIN_PASSWORD_LENGTH : undefined}
          className="h-12 pr-12"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
};

const Auth = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { login } = useAuth();

  // /auth/signup opens the sign-up tab, /auth/login the sign-in tab.
  const mode: Mode = location.pathname.endsWith("/signup") ? "signup" : "login";

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [signupUsername, setSignupUsername] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  const handleAuth = async (event: FormEvent, type: Mode) => {
    event.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (type === "login") {
        await apiFetch("/api/auth/login", {
          method: "POST",
          body: { email: loginEmail.trim(), password: loginPassword },
        });
      } else {
        await apiFetch("/api/auth/signup", {
          method: "POST",
          body: {
            username: signupUsername.trim(),
            email: signupEmail.trim(),
            password: signupPassword,
          },
        });
      }

      // Wait until the context has picked up the new session cookie before
      // moving on, otherwise the protected route bounces back to the login.
      const signedIn = await login();
      if (!signedIn) {
        throw new Error(
          "You're signed in, but your browser blocked the session cookie. Allow third-party cookies for this site and try again."
        );
      }

      toast({
        title: type === "login" ? "Welcome back" : "Account created",
        description:
          type === "login"
            ? "You're signed in."
            : "You're all set. Create your first session.",
      });
      navigate("/dashboard");
    } catch (err) {
      setError(errorMessage(err, "An unexpected error occurred."));
    } finally {
      setIsLoading(false);
    }
  };

  const errorBanner = error && (
    <p
      role="alert"
      className="flex items-start gap-2 border-l-2 border-losing pl-3 text-sm font-medium text-losing"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {error}
    </p>
  );

  const switchMode = (next: Mode) => {
    setError(null);
    navigate(`/auth/${next}`, { replace: true });
  };

  return (
    <main className="mx-auto max-w-md px-4 py-10 sm:px-6 sm:py-16">
      <h1 className="text-4xl font-extrabold tracking-[-0.02em] sm:text-5xl">
        {mode === "login" ? "Sign in" : "Create your account"}
      </h1>
      <p className="mt-3 text-muted-foreground">
        {mode === "login"
          ? "Sign in to run and review your sessions."
          : "Speaker accounts are free. Audience members never need one."}
      </p>

      {mode === "login" ? (
        <form className="mt-8 space-y-5" onSubmit={(e) => handleAuth(e, "login")}>
          <div className="space-y-2">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              className="h-12"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
            />
          </div>
          <PasswordField
            id="login-password"
            value={loginPassword}
            onChange={setLoginPassword}
            autoComplete="current-password"
          />
          {errorBanner}
          <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="animate-spin" />}
            {isLoading ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      ) : (
        <form className="mt-8 space-y-5" onSubmit={(e) => handleAuth(e, "signup")}>
          <div className="space-y-2">
            <Label htmlFor="signup-username">Username</Label>
            <Input
              id="signup-username"
              type="text"
              autoComplete="username"
              required
              maxLength={40}
              placeholder="johnspeaker"
              className="h-12"
              value={signupUsername}
              onChange={(e) => setSignupUsername(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              className="h-12"
              value={signupEmail}
              onChange={(e) => setSignupEmail(e.target.value)}
            />
          </div>
          <PasswordField
            id="signup-password"
            value={signupPassword}
            onChange={setSignupPassword}
            autoComplete="new-password"
            hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          />
          {errorBanner}
          <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="animate-spin" />}
            {isLoading ? "Creating account..." : "Create account"}
          </Button>
        </form>
      )}

      <div className="mt-8 space-y-2 border-t pt-6 text-sm text-muted-foreground">
        <p>
          {mode === "login" ? "No account yet? " : "Already have an account? "}
          <button
            type="button"
            className="link"
            onClick={() => switchMode(mode === "login" ? "signup" : "login")}
          >
            {mode === "login" ? "Create one" : "Sign in"}
          </button>
        </p>
        <p>
          Here to give feedback, not a talk?{" "}
          <Link to="/join" className="link">
            Join with a code
          </Link>
        </p>
      </div>
    </main>
  );
};

export default Auth;
