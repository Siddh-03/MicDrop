import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, Clock, ShieldCheck, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import Footer from "@/components/Footer";

const VALUES = [
  {
    icon: Clock,
    title: "Respect everyone's time",
    text: "A talk that has lost the room costs every person in it. Knowing early lets the speaker fix it.",
  },
  {
    icon: TrendingUp,
    title: "Improve while it matters",
    text: "Feedback that arrives during the talk can still change the talk. A form next week can't.",
  },
  {
    icon: ShieldCheck,
    title: "Honest because it's safe",
    text: "No names, no accounts for the audience. People say what they think when nobody is watching.",
  },
];

const FOR_SPEAKERS = [
  "A live gauge of how many people are still with you",
  "A private alert when engagement falls under 40%",
  "The reasons behind \"Losing me\" votes, tallied as they come in",
  "A grace period so nobody judges your first minutes",
  "Audience questions ranked by upvotes, and a pulse check to re-poll the room",
  "A report after every session: engagement over time, ratings and questions",
];

const FOR_AUDIENCES = [
  "Join with a 6-digit code or a QR scan, no sign-up",
  "Two buttons, and you can change your vote at any time",
  "Completely anonymous: the speaker sees totals only",
  "Works in any phone browser, nothing to install",
  "Ask questions anonymously and upvote the ones you want answered",
  "Send applause and other reactions with one tap",
];

const FAQS = [
  {
    question: "Is the feedback really anonymous?",
    answer:
      "Yes. Audience members never create an account or enter a name or email. They join with a session code and vote. The speaker sees totals only, never who pressed what.",
  },
  {
    question: "Isn't this mean to speakers?",
    answer:
      "It's the opposite. The numbers are private to the speaker, and they arrive while there is still time to act on them: slow down, recap, ask a question. Silent disengagement is what's unkind.",
  },
  {
    question: "How does the grace period work?",
    answer:
      "When you create a session you choose a grace period between 1 and 30 minutes. The audience can join before and during it, but the voting buttons stay locked until that much time has passed after you press Start. It gives you room to find your rhythm.",
  },
  {
    question: "What happens when engagement drops?",
    answer:
      "Engagement is the share of \"Engaged\" votes among everyone who has voted. If it falls below 40%, the speaker's screen shows an alert and, on phones that support it, vibrates. The audience sees nothing.",
  },
  {
    question: "Can people change their vote?",
    answer:
      "As often as they like. The gauge always reflects how the people currently in the room feel right now, not a one-off verdict.",
  },
  {
    question: "What is a pulse check?",
    answer:
      "Votes stay until someone changes them, so after a change of topic the gauge can be out of date. A pulse check clears every vote and asks the audience to vote again, giving the speaker a fresh read of the room.",
  },
  {
    question: "What do I get after the session?",
    answer:
      "A report with the engagement curve over the whole talk, the peak audience, how many people voted, the reasons behind \"Losing me\" votes, ratings, reactions and every question that was asked. The timeline can be exported as a CSV file.",
  },
  {
    question: "Can I use this for any type of presentation?",
    answer:
      "Yes: business presentations, lectures, workshops, training sessions, conference talks, or any situation where you speak and want to know if it's landing.",
  },
  {
    question: "Do I need to install an app?",
    answer:
      "No. MicDrop runs in the browser for both speakers and audience members, on phones and computers.",
  },
];

const CheckList = ({ items, tone }: { items: string[]; tone: "primary" | "engaged" }) => (
  <ul className="mt-4 space-y-3">
    {items.map((item) => (
      <li key={item} className="flex items-start gap-3">
        <span
          className={`mt-2 h-2 w-2 shrink-0 rounded-full ${
            tone === "primary" ? "bg-primary" : "bg-engaged"
          }`}
          aria-hidden="true"
        />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);

const About = () => {
  const location = useLocation();

  // /faq is the same page, scrolled to the questions.
  useEffect(() => {
    if (location.pathname === "/faq") {
      document.getElementById("faq")?.scrollIntoView({ block: "start" });
    }
  }, [location.pathname]);

  return (
    <div>
      <section className="spotlight">
        <div className="mx-auto max-w-3xl px-6 py-16 text-center md:py-20">
          <p className="eyebrow">About MicDrop</p>
          <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">
            Great talks are built on{" "}
            <span className="text-gradient">honest rooms.</span>
          </h1>
          <p className="mt-5 text-lg text-muted-foreground">
            Most presentation feedback is late, polite, or missing. MicDrop
            gives speakers the truth while they are still on stage, and gives
            audiences a way to say it without saying a word.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-16">
        <div className="grid gap-6 md:grid-cols-3">
          {VALUES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="surface p-6">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-lg font-semibold">{title}</h2>
              <p className="mt-1.5 text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="surface p-6 sm:p-8">
            <p className="eyebrow">For speakers</p>
            <h2 className="mt-1 text-2xl font-bold">Know before it's over</h2>
            <CheckList items={FOR_SPEAKERS} tone="primary" />
          </div>
          <div className="surface p-6 sm:p-8">
            <p className="eyebrow">For audiences</p>
            <h2 className="mt-1 text-2xl font-bold">Say it with one tap</h2>
            <CheckList items={FOR_AUDIENCES} tone="engaged" />
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-20 border-y border-border/70 bg-muted/40">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <p className="eyebrow">FAQ</p>
          <h2 className="mt-2 text-3xl font-bold">Questions people ask first</h2>
          <Accordion type="single" collapsible className="mt-6 w-full">
            {FAQS.map((faq, index) => (
              <AccordionItem key={faq.question} value={`item-${index}`}>
                <AccordionTrigger className="text-left text-base font-semibold">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-base text-muted-foreground">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-6 py-16 text-center">
        <h2 className="text-3xl font-bold">Try it on your next talk</h2>
        <p className="mt-3 text-muted-foreground">
          Setting up a session takes about a minute, and it's free.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild variant="hero" size="lg">
            <Link to="/auth/signup">
              Host a session
              <ArrowRight />
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/join">Join a session</Link>
          </Button>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default About;
