import { FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  BarChart3,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, errorMessage } from "@/lib/api";

const MIN_PASSWORD_LENGTH = 6;

type Mode = "login" | "signup";

const SELLING_POINTS = [
  {
    icon: QrCode,
    text: "A code and QR for every talk. Your audience joins in seconds.",
  },
  {
    icon: BarChart3,
    text: "One gauge that tells you if the room is with you, live.",
  },
  {
    icon: ShieldCheck,
    text: "Only you see the numbers. The audience stays anonymous.",
  },
];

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
        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          minLength={hint ? MIN_PASSWORD_LENGTH : undefined}
          className="h-12 px-10"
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
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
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
      className="flex items-start gap-2 rounded-xl bg-losing/10 px-4 py-3 text-sm font-medium text-losing"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      {error}
    </p>
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] lg:grid lg:grid-cols-2">
      {/* Brand panel (desktop only) */}
      <aside className="dark stage spotlight hidden flex-col justify-center px-12 py-16 lg:flex">
        <p className="eyebrow">For speakers</p>
        <h2 className="mt-3 max-w-md text-4xl font-extrabold leading-tight">
          Know if the room is with you{" "}
          <span className="text-gradient">while you can still fix it.</span>
        </h2>
        <ul className="mt-10 space-y-5">
          {SELLING_POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex max-w-md items-start gap-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <span className="pt-2 text-muted-foreground">{text}</span>
            </li>
          ))}
        </ul>
      </aside>

      <main className="flex items-center justify-center px-6 py-10 sm:py-16">
        <div className="w-full max-w-sm">
          <h1 className="text-3xl font-extrabold">
            {mode === "login" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-2 text-muted-foreground">
            {mode === "login"
              ? "Sign in to run and review your sessions."
              : "Speaker accounts are free. Audience members never need one."}
          </p>

          <Tabs
            value={mode}
            onValueChange={(tab) => {
              setError(null);
              navigate(`/auth/${tab}`, { replace: true });
            }}
            className="mt-8 w-full"
          >
            <TabsList className="grid h-11 w-full grid-cols-2">
              <TabsTrigger value="login" className="h-9">
                Sign in
              </TabsTrigger>
              <TabsTrigger value="signup" className="h-9">
                Sign up
              </TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="mt-6">
              <form className="space-y-5" onSubmit={(e) => handleAuth(e, "login")}>
                <div className="space-y-2">
                  <Label htmlFor="login-email">Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="you@example.com"
                      className="h-12 pl-10"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                    />
                  </div>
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
            </TabsContent>

            <TabsContent value="signup" className="mt-6">
              <form className="space-y-5" onSubmit={(e) => handleAuth(e, "signup")}>
                <div className="space-y-2">
                  <Label htmlFor="signup-username">Username</Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="signup-username"
                      type="text"
                      autoComplete="username"
                      required
                      maxLength={40}
                      placeholder="johnspeaker"
                      className="h-12 pl-10"
                      value={signupUsername}
                      onChange={(e) => setSignupUsername(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="signup-email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="you@example.com"
                      className="h-12 pl-10"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                    />
                  </div>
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
            </TabsContent>
          </Tabs>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            Here to give feedback, not a talk?{" "}
            <Link to="/join" className="font-semibold text-primary hover:underline">
              Join with a code
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default Auth;
