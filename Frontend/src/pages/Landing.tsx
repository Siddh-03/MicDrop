import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BellRing,
  EyeOff,
  LineChart,
  MessageCircleQuestion,
  ThumbsDown,
  ThumbsUp,
  Timer,
  Users,
  ListChecks,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import EngagementGauge from "@/components/EngagementGauge";
import Footer from "@/components/Footer";
import { LiveDot } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { getEngagement, SESSION_CODE_LENGTH } from "@/lib/session";

// Scripted numbers for the preview card in the hero: a talk that dips and
// then wins the room back.
const PREVIEW_FRAMES = [
  { positive: 41, negative: 9 },
  { positive: 38, negative: 13 },
  { positive: 31, negative: 21 },
  { positive: 22, negative: 31 },
  { positive: 19, negative: 35 },
  { positive: 27, negative: 27 },
  { positive: 36, negative: 18 },
  { positive: 44, negative: 10 },
];

const HeroPreview = () => {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const timer = setInterval(
      () => setFrame((current) => (current + 1) % PREVIEW_FRAMES.length),
      2400
    );
    return () => clearInterval(timer);
  }, []);

  const { positive, negative } = PREVIEW_FRAMES[frame];
  const engagement = getEngagement(positive, negative);
  const total = positive + negative;

  return (
    <div
      className="surface relative mx-auto w-full max-w-md p-6 shadow-glow"
      aria-hidden="true"
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-losing">
          <LiveDot /> Live
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <Users className="h-4 w-4" /> 58 in the room
        </span>
      </div>

      <EngagementGauge engagement={engagement} className="mt-6 max-w-xs" />
      <p className="mt-3 text-center font-display text-lg font-semibold">
        {engagement.label}
      </p>

      <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-muted">
        <div
          className="bg-engaged transition-all duration-700"
          style={{ width: `${(positive / total) * 100}%` }}
        />
        <div
          className="bg-losing transition-all duration-700"
          style={{ width: `${(negative / total) * 100}%` }}
        />
      </div>
      <div className="mt-2 flex justify-between text-sm">
        <span className="inline-flex items-center gap-1.5 text-engaged">
          <ThumbsUp className="h-4 w-4" /> {positive} engaged
        </span>
        <span className="inline-flex items-center gap-1.5 text-losing">
          {negative} losing me <ThumbsDown className="h-4 w-4" />
        </span>
      </div>
    </div>
  );
};

const STEPS = [
  {
    title: "Create a session",
    text: "Give your talk a title and a start time. You get a 6-digit code and a QR code to put on your first slide.",
  },
  {
    title: "The room joins in seconds",
    text: "People scan or type the code on their phone. No app, no account, no names.",
  },
  {
    title: "Read the room while you talk",
    text: "Two buttons for them, one gauge for you. If the room starts slipping away, you know right then.",
  },
];

const FEATURES = [
  {
    icon: Timer,
    title: "A grace period to warm up",
    text: "Voting stays locked for the first minutes of your talk, so nobody judges your opening line.",
  },
  {
    icon: EyeOff,
    title: "Anonymous by design",
    text: "The audience never signs in. You see totals, never who pressed what.",
  },
  {
    icon: BellRing,
    title: "An alert only you can see",
    text: "When engagement falls under 40%, your screen tells you. The audience sees nothing.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Questions that rank themselves",
    text: "The audience asks anonymously and upvotes. You see what the room wants answered most.",
  },
  {
    icon: LineChart,
    title: "A report when you're done",
    text: "The engagement curve of the whole talk, ratings, reactions and questions, ready to export.",
  },
  {
    icon: ListChecks,
    title: "Tells you why",
    text: "A \"losing me\" vote can carry a reason: too fast, unclear, hard to hear. You get the tally live.",
  },
];

const Landing = () => {
  const navigate = useNavigate();
  const { authState } = useAuth();
  const [code, setCode] = useState("");

  const hostPath =
    authState.status === "authenticated" ? "/create-session" : "/auth/signup";

  const handleJoin = (event: FormEvent) => {
    event.preventDefault();
    navigate(code ? `/join?code=${code}` : "/join");
  };

  return (
    <div>
      {/* Hero: always lit like a stage, whatever the theme. */}
      <section className="dark stage spotlight relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 md:py-24 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="animate-rise">
            <p className="eyebrow">Live audience feedback for speakers</p>
            <h1 className="mt-4 text-5xl font-extrabold leading-[1.02] sm:text-6xl lg:text-7xl">
              Earn it.
              <br />
              <span className="text-gradient">Or we'll drop it for you.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              MicDrop shows you, second by second, whether the room is still
              with you. Your audience taps <strong className="text-engaged">Engaged</strong> or{" "}
              <strong className="text-losing">Losing me</strong> on their phones.
              You see it on stage and fix it before the talk is over.
            </p>

            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
              <Button asChild variant="hero" size="xl">
                <Link to={hostPath}>
                  Host a session
                  <ArrowRight />
                </Link>
              </Button>
              <span className="text-center text-sm text-muted-foreground sm:text-left">
                Free. Takes about a minute.
              </span>
            </div>

            <form
              onSubmit={handleJoin}
              className="mt-10 max-w-md rounded-2xl border bg-card/70 p-4 backdrop-blur"
            >
              <label
                htmlFor="hero-code"
                className="text-sm font-semibold text-foreground"
              >
                In the audience? Enter the code on the screen.
              </label>
              <div className="mt-3 flex gap-2">
                <Input
                  id="hero-code"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="123456"
                  maxLength={SESSION_CODE_LENGTH}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="code-digits h-12 text-center text-xl md:text-xl"
                  aria-describedby="hero-code-hint"
                />
                <Button type="submit" variant="engaged" size="lg">
                  Join
                </Button>
              </div>
              <p id="hero-code-hint" className="mt-2 text-xs text-muted-foreground">
                No sign-up. Your votes are anonymous.
              </p>
            </form>
          </div>

          <div className="animate-rise [animation-delay:120ms]">
            <HeroPreview />
            <p className="mt-4 text-center text-sm text-muted-foreground">
              What the speaker sees during the talk
            </p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:py-20">
        <p className="eyebrow">How it works</p>
        <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
          From first slide to honest feedback in three steps
        </h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="surface p-6">
              <span className="font-display text-5xl font-extrabold text-primary/30">
                {index + 1}
              </span>
              <h3 className="mt-3 text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section className="border-y border-border/70 bg-muted/40">
        <div className="mx-auto max-w-6xl px-6 py-16 md:py-20">
          <p className="eyebrow">Why speakers use it</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold sm:text-4xl">
            Feedback forms arrive a week late. This arrives mid-sentence.
          </h2>
          <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-1.5 text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Two doors */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:py-20">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="surface flex flex-col p-8">
            <p className="eyebrow">For speakers and organisers</p>
            <h2 className="mt-2 text-2xl font-bold">Run your next talk with a live gauge</h2>
            <p className="mt-2 flex-1 text-muted-foreground">
              Lectures, pitches, workshops, conference talks. Create a session,
              share the code, and watch the room.
            </p>
            <Button asChild size="lg" className="mt-6 self-start">
              <Link to={hostPath}>
                Create a session
                <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="surface flex flex-col p-8">
            <p className="eyebrow">For the audience</p>
            <h2 className="mt-2 text-2xl font-bold">Got a code? You're ten seconds away</h2>
            <p className="mt-2 flex-1 text-muted-foreground">
              Type the code, pick a button. You can change your mind as often
              as you like, and nobody knows it was you.
            </p>
            <Button asChild variant="engaged" size="lg" className="mt-6 self-start">
              <Link to="/join">
                Join a session
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Landing;
