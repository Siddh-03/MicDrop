import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import FaqList from "@/components/FaqList";
import Footer from "@/components/Footer";
import { FAQS } from "@/lib/faq";

const FOR_SPEAKERS = [
  "A live gauge of how many people are still with you",
  "A private alert when engagement falls under 40%",
  "The reasons behind \"Losing me\" votes, counted as they come in",
  "A grace period, so nobody judges your first minutes",
  "Audience questions ranked by upvotes, and a pulse check to ask the room again",
  "A report after every session: engagement over time, ratings and questions",
];

const FOR_AUDIENCES = [
  "Join with a 6-digit code or a QR scan, no sign-up",
  "Two buttons, and you can change your vote at any time",
  "Anonymous: the speaker sees totals only",
  "Works in any phone browser, nothing to install",
  "Ask questions anonymously and upvote the ones you want answered",
  "Send applause and other reactions with one tap",
];

const PlainList = ({ items }: { items: string[] }) => (
  <ul className="mt-4 border-t">
    {items.map((item) => (
      <li key={item} className="border-b py-3">
        {item}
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
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-10 sm:px-6 lg:pb-20 lg:pt-16">
        <h1 className="max-w-4xl text-4xl font-extrabold leading-[1.02] tracking-[-0.02em] sm:text-6xl">
          Most feedback on a talk arrives late, polite, or not at all.
        </h1>
        <div className="mt-8 grid max-w-4xl gap-6 text-lg sm:grid-cols-2 sm:gap-10">
          <p>
            A talk that has lost the room costs every person in it. The
            speaker is usually the last to find out, a week later, from a form
            three people filled in.
          </p>
          <p>
            MicDrop moves that moment forward. The room says how it is going
            with one tap, without names, and the speaker sees it while there
            is still time to slow down, recap, or ask a question.
          </p>
        </div>
      </section>

      <section className="border-t">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:px-6 md:grid-cols-2 lg:gap-16 lg:py-20">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">For speakers</h2>
            <p className="mt-2 text-muted-foreground">
              Know before it's over.
            </p>
            <PlainList items={FOR_SPEAKERS} />
          </div>
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">For the audience</h2>
            <p className="mt-2 text-muted-foreground">Say it with one tap.</p>
            <PlainList items={FOR_AUDIENCES} />
          </div>
        </div>
      </section>

      <section id="faq" className="scroll-mt-20 border-t">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:py-20">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">Questions</h2>
            <p className="mt-4 text-muted-foreground">
              Giving a talk soon?{" "}
              <Link to="/auth/signup" className="link">
                Host a session
              </Link>
              . Holding a code?{" "}
              <Link to="/join" className="link">
                Join one
              </Link>
              .
            </p>
          </div>
          <FaqList items={FAQS} />
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default About;
