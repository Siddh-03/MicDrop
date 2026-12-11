import { FormEvent, useState } from "react";
import { ArrowBigUp, Check, Loader2, MessageCircleQuestion, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { LiveQuestion, MAX_QUESTION_LENGTH } from "@/lib/session";
import { cn } from "@/lib/utils";

interface AskQuestionsProps {
  questions: LiveQuestion[];
  // Ids of questions this person has upvoted (their own included).
  upvoted: number[];
  // Resolves to an error message, or null when the question was accepted.
  onAsk: (text: string) => Promise<string | null>;
  onUpvote: (id: number) => void;
}

// Audience Q&A: a button that opens a bottom sheet to ask and upvote.
const AskQuestions = ({ questions, upvoted, onAsk, onUpvote }: AskQuestionsProps) => {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openCount = questions.filter((q) => !q.answered).length;
  const trimmed = text.trim();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (trimmed.length < 3 || sending) return;
    setSending(true);
    setError(null);
    const problem = await onAsk(trimmed);
    setSending(false);
    if (problem) setError(problem);
    else setText("");
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="lg" className="w-full justify-between">
          <span className="inline-flex items-center gap-2">
            <MessageCircleQuestion />
            Ask or upvote a question
          </span>
          <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-sm font-bold tabular-nums text-primary">
            {openCount}
          </span>
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[88dvh] max-w-xl flex-col rounded-t-3xl"
      >
        <SheetHeader className="text-left">
          <SheetTitle className="font-display text-2xl">Questions</SheetTitle>
          <SheetDescription>
            Anonymous. Upvote the ones you want answered.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-2">
          <label htmlFor="question-text" className="sr-only">
            Your question
          </label>
          <Textarea
            id="question-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value.slice(0, MAX_QUESTION_LENGTH));
              setError(null);
            }}
            placeholder="What would you like the speaker to answer?"
            rows={2}
            className="resize-none text-base"
            aria-describedby="question-help"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p
              id="question-help"
              role={error ? "alert" : undefined}
              className={cn(
                "text-xs",
                error ? "font-medium text-losing" : "text-muted-foreground"
              )}
            >
              {error || `${text.length}/${MAX_QUESTION_LENGTH}`}
            </p>
            <Button type="submit" disabled={trimmed.length < 3 || sending}>
              {sending ? <Loader2 className="animate-spin" /> : <Send />}
              Ask
            </Button>
          </div>
        </form>

        <div className="-mx-2 mt-4 flex-1 overflow-y-auto px-2 pb-2">
          {questions.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No questions yet. Be the first to ask.
            </p>
          ) : (
            <ul className="space-y-2">
              {questions.map((question) => {
                const mine = upvoted.includes(question.id);
                return (
                  <li
                    key={question.id}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3",
                      question.answered && "bg-muted/50"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => onUpvote(question.id)}
                      disabled={question.answered}
                      aria-pressed={mine}
                      aria-label={`Upvote, ${question.votes} so far`}
                      className={cn(
                        "flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-lg border transition-colors active:scale-95",
                        mine
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-background",
                        question.answered && "opacity-60"
                      )}
                    >
                      <ArrowBigUp className="h-5 w-5" aria-hidden="true" />
                      <span className="font-display text-base font-bold leading-none tabular-nums">
                        {question.votes}
                      </span>
                    </button>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="break-words font-medium">{question.text}</p>
                      {question.answered && (
                        <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-engaged">
                          <Check className="h-3.5 w-3.5" /> Answered
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

export default AskQuestions;
