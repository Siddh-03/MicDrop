import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FaqList from "@/components/FaqList";
import Footer from "@/components/Footer";
import ReasonList from "@/components/live/ReasonList";
import RoomReadout from "@/components/live/RoomReadout";
import VoteButton from "@/components/live/VoteButton";
import { useAuth } from "@/context/AuthContext";
import { FAQS } from "@/lib/faq";
import { SESSION_CODE_LENGTH, VoteType } from "@/lib/session";

// The room the "Try it" panel starts with: 40 made-up people.
const DEMO_START = { positive: 26, negative: 14 };
// How many of them follow each tap, and how fast.
const DEMO_FOLLOWERS = 5;
const DEMO_FOLLOW_MS = 320;

// The real vote buttons wired to the real gauge. The visitor's tap is one
// vote; a few simulated people then follow it so the gauge has somewhere to go.
const TryIt = () => {
  const [room, setRoom] = useState(DEMO_START);
  const [myVote, setMyVote] = useState<VoteType | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    []
  );

  const handleVote = (vote: VoteType) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];

    if (vote !== myVote) {
      setRoom((current) => ({
        positive:
          current.positive +
          (vote === "positive" ? 1 : 0) -
          (myVote === "positive" ? 1 : 0),
        negative:
          current.negative +
          (vote === "negative" ? 1 : 0) -
          (myVote === "negative" ? 1 : 0),
      }));
      setMyVote(vote);
    }

    for (let step = 1; step <= DEMO_FOLLOWERS; step++) {
      timers.current.push(
        setTimeout(() => {
          setRoom((current) => {
            const from = vote === "positive" ? "negative" : "positive";
            // Always leave a few people on the other side.
            if (current[from] <= 3) return current;
            return {
              ...current,
              [from]: current[from] - 1,
              [vote]: current[vote] + 1,
            };
          });
        }, step * DEMO_FOLLOW_MS)
      );
    }
  };

  return (
    <section
      className="rounded-lg border border-foreground"
      aria-labelledby="try-it-heading"
    >
      <div className="flex items-baseline justify-between gap-4 border-b border-foreground px-5 py-3">
        <h2 id="try-it-heading" className="text-lg font-bold">
          Try it
        </h2>
        <p className="text-sm text-muted-foreground">
          A made-up room of {DEMO_START.positive + DEMO_START.negative}
        </p>
      </div>
      <div className="p-5">
        <RoomReadout
          positive={room.positive}
          negative={room.negative}
          showHint={false}
        />
        <div className="mt-6 grid gap-3">
          <VoteButton
            type="positive"
            compact
            selected={myVote === "positive"}
            dimmed={myVote === "negative"}
            onVote={handleVote}
          />
          <VoteButton
            type="negative"
            compact
            selected={myVote === "negative"}
            dimmed={myVote === "positive"}
            onVote={handleVote}
          />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          These are the two buttons your audience gets. Your tap counts once.
          A few of the made-up people follow you, so the gauge has somewhere
          to go.
        </p>
      </div>
    </section>
  );
};

// A real component shown with example data. It cannot be operated.
const Sample = ({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) => (
  <figure className={className}>
    <figcaption className="mb-2 text-sm text-muted-foreground">
      Sample: {label}
    </figcaption>
    <div
      aria-hidden="true"
      className="pointer-events-none select-none"
      // Keeps the example out of the tab order as well.
      ref={(element) => element?.setAttribute("inert", "")}
    >
      {children}
    </div>
  </figure>
);

const STEPS = [
  {
    title: "Create a session",
    text: "Give the talk a title and a start time. You get a six-digit code and a QR code for your first slide.",
  },
  {
    title: "The room joins",
    text: "People scan the QR code or type the code on their phone. No app, no account, no names.",
  },
  {
    title: "Read the room while you talk",
    text: "Two buttons for them, one gauge for you. If engagement falls under 40%, your screen says so. Theirs doesn't.",
  },
];

const SPEAKER_POINTS = [
  "A private alert when engagement falls under 40%.",
  "The reasons behind \"Losing me\" votes, counted as they come in.",
  "Audience questions, ranked by upvotes.",
  "A pulse check that clears the votes and asks the room again.",
  "A report afterwards with the whole engagement curve, and a CSV of it.",
];

const AUDIENCE_POINTS = [
  "Join with a code or a QR scan. Nothing to install.",
  "Change your vote as often as the talk changes.",
  "Say why with one tap, ask a question, send applause.",
  "No name and no account. The speaker sees totals, never people.",
];

const PlainList = ({ items }: { items: string[] }) => (
  <ul className="mt-6 border-t">
    {items.map((item) => (
      <li key={item} className="border-b py-3">
        {item}
      </li>
    ))}
  </ul>
);

const noop = () => {};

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
      <section className="mx-auto grid max-w-6xl gap-12 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:pb-24 lg:pt-16">
        <div>
          <h1 className="text-[3.25rem] font-extrabold leading-[0.92] tracking-[-0.03em] sm:text-7xl lg:text-[5.75rem]">
            Earn it.
            <br />
            Or we'll drop it for you.
          </h1>
          <p className="mt-6 max-w-xl text-lg sm:text-xl">
            MicDrop tells you, while you are still talking, whether the room is
            with you. People tap{" "}
            <strong className="font-bold text-engaged">Engaged</strong> or{" "}
            <strong className="font-bold text-losing">Losing me</strong> on
            their phones. You watch one number.
          </p>

          <div className="mt-9 flex flex-col gap-6 sm:flex-row sm:items-end sm:gap-5">
            <Button asChild size="xl">
              <Link to={hostPath}>Host a session</Link>
            </Button>
            <form
              onSubmit={handleJoin}
              className="sm:border-l sm:pl-5"
              aria-label="Join a session"
            >
              <label htmlFor="hero-code" className="label">
                In the audience? Enter the code.
              </label>
              <div className="mt-1.5 flex gap-2">
                <Input
                  id="hero-code"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="123456"
                  maxLength={SESSION_CODE_LENGTH}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="code-digits h-14 w-full text-xl sm:w-40 md:text-xl"
                />
                <Button type="submit" variant="outline" size="xl">
                  Join
                </Button>
              </div>
            </form>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Free for speakers. The audience needs no account and stays
            anonymous.
          </p>
        </div>

        <TryIt />
      </section>

      <section className="border-t">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-20">
          <h2 className="text-3xl font-bold sm:text-4xl">How it works</h2>
          <ol className="border-t border-foreground">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-b py-6 sm:grid-cols-[3.5rem_1fr_1.4fr]"
              >
                <span
                  className="font-display text-3xl font-extrabold tabular-nums leading-none"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <h3 className="text-xl font-bold">{step.title}</h3>
                <p className="col-start-2 mt-2 text-muted-foreground sm:col-start-3 sm:mt-0">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">
              What the speaker sees
            </h2>
            <p className="mt-4 max-w-md text-lg text-muted-foreground">
              One number, big enough to read from the lectern. Everything else
              waits below it until you have a second to look.
            </p>
            <PlainList items={SPEAKER_POINTS} />
          </div>
          <Sample label="a talk that is slipping, three minutes in">
            <div className="dark stage rounded-lg border p-5 sm:p-6">
              <p className="mb-6 rounded-lg bg-losing-solid px-4 py-3 text-white">
                <span className="block font-display text-lg font-bold">
                  You're losing the room
                </span>
                <span className="text-sm font-medium">
                  Change something now: slow down, recap, or ask the audience
                  a question.
                </span>
              </p>
              <RoomReadout positive={18} negative={35} showHint={false} />
              <dl className="mt-6 grid grid-cols-2 border-t text-sm">
                <div className="border-r py-3 pr-4">
                  <dt className="text-muted-foreground">In the room</dt>
                  <dd className="font-display text-2xl font-extrabold tabular-nums">
                    58
                  </dd>
                </div>
                <div className="py-3 pl-4">
                  <dt className="text-muted-foreground">Votes</dt>
                  <dd className="font-display text-2xl font-extrabold tabular-nums">
                    53
                  </dd>
                </div>
              </dl>
            </div>
          </Sample>
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">
              What the audience sees
            </h2>
            <p className="mt-4 max-w-md text-lg text-muted-foreground">
              Two buttons on a phone. That's the whole job, and it takes less
              attention than checking the time.
            </p>
            <PlainList items={AUDIENCE_POINTS} />
          </div>
          <Sample
            label="someone who has just tapped Losing me"
            className="w-full max-w-sm lg:justify-self-end"
          >
            <div className="rounded-lg border p-4">
              <p className="font-display text-xl font-extrabold">
                How is it going right now?
              </p>
              <div className="mt-4 grid gap-3">
                <VoteButton
                  type="positive"
                  compact
                  selected={false}
                  dimmed
                  onVote={noop}
                />
                <VoteButton
                  type="negative"
                  compact
                  selected
                  dimmed={false}
                  onVote={noop}
                />
              </div>
              <p className="mb-2 mt-5 font-semibold">
                What's getting in the way?
              </p>
              <ReasonList selected={["Speaking too fast"]} onToggle={noop} />
            </div>
          </Sample>
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-20">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">Questions</h2>
            <p className="mt-4 text-muted-foreground">
              The ones people ask first.{" "}
              <Link to="/faq" className="link">
                See all of them
              </Link>
            </p>
          </div>
          <FaqList items={FAQS.slice(0, 5)} />
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Landing;
