export interface Faq {
  question: string;
  answer: string;
}

// The first few are also shown on the landing page.
export const FAQS: Faq[] = [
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
    question: "Do I need to install an app?",
    answer:
      "No. MicDrop runs in the browser for both speakers and audience members, on phones and computers.",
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
];
