import { ArrowBigUp, Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LiveQuestion } from "@/lib/session";
import { cn } from "@/lib/utils";

interface QuestionsPanelProps {
  questions: LiveQuestion[];
  onUpdate: (id: number, action: "answered" | "reopen" | "dismiss") => void;
}

// The speaker's view of audience questions, most upvoted first.
const QuestionsPanel = ({ questions, onUpdate }: QuestionsPanelProps) => {
  const open = questions.filter((q) => !q.answered);
  const answered = questions.filter((q) => q.answered);

  return (
    <section className="surface p-5" aria-labelledby="questions-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="questions-heading" className="eyebrow">
          Questions from the room
        </h3>
        <p className="text-sm text-muted-foreground">
          {open.length} open
          {answered.length > 0 && ` · ${answered.length} answered`}
        </p>
      </div>

      {questions.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No questions yet. Audience members can ask anonymously and upvote
          each other's questions, so the ones that matter rise to the top.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {[...open, ...answered].map((question) => (
            <li
              key={question.id}
              className={cn(
                "flex items-start gap-3 rounded-xl border p-3",
                question.answered && "bg-muted/50 text-muted-foreground"
              )}
            >
              <span
                className="flex w-11 shrink-0 flex-col items-center rounded-lg bg-primary/15 py-1 text-primary"
                aria-label={`${question.votes} ${question.votes === 1 ? "upvote" : "upvotes"}`}
              >
                <ArrowBigUp className="h-4 w-4" aria-hidden="true" />
                <span className="font-display text-lg font-bold leading-none tabular-nums">
                  {question.votes}
                </span>
              </span>
              <p
                className={cn(
                  "min-w-0 flex-1 break-words pt-1 text-base font-medium",
                  question.answered && "line-through decoration-1"
                )}
              >
                {question.text}
              </p>
              <div className="flex shrink-0 gap-1">
                {question.answered ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onUpdate(question.id, "reopen")}
                    aria-label="Mark as not answered"
                    title="Mark as not answered"
                  >
                    <RotateCcw />
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onUpdate(question.id, "answered")}
                  >
                    <Check />
                    Answered
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:bg-losing/10 hover:text-losing"
                  onClick={() => onUpdate(question.id, "dismiss")}
                  aria-label="Remove question"
                  title="Remove question"
                >
                  <X />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default QuestionsPanel;
