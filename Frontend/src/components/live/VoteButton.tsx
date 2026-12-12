import { Check, ThumbsDown, ThumbsUp } from "lucide-react";
import type { VoteType } from "@/lib/session";
import { cn } from "@/lib/utils";

interface VoteButtonProps {
  type: VoteType;
  // This is the person's current vote.
  selected: boolean;
  // The other button is the current vote.
  dimmed: boolean;
  onVote: (type: VoteType) => void;
  // Shorter version, for when two buttons share a narrow column.
  compact?: boolean;
  disabled?: boolean;
}

// One of the two votes. A flat block of colour with a thumb-sized target.
const VoteButton = ({
  type,
  selected,
  dimmed,
  onVote,
  compact = false,
  disabled = false,
}: VoteButtonProps) => {
  const positive = type === "positive";
  const Icon = positive ? ThumbsUp : ThumbsDown;
  return (
    <button
      type="button"
      onClick={() => onVote(type)}
      aria-pressed={selected}
      disabled={disabled}
      className={cn(
        "relative flex w-full flex-1 select-none items-center gap-4 rounded-lg border-2 px-5 text-left transition-colors active:opacity-90",
        compact ? "min-h-[5.5rem] py-4" : "min-h-[8rem] py-6",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        // The button that is not the current vote steps back to an outline,
        // but stays fully readable and tappable.
        dimmed
          ? positive
            ? "border-engaged bg-background text-engaged"
            : "border-losing bg-background text-losing"
          : positive
          ? "border-engaged-solid bg-engaged-solid text-white"
          : "border-losing-solid bg-losing-solid text-white"
      )}
    >
      <Icon
        className={cn("shrink-0", compact ? "h-8 w-8" : "h-10 w-10")}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block font-display font-extrabold leading-none",
            compact ? "text-2xl" : "text-3xl sm:text-4xl"
          )}
        >
          {positive ? "Engaged" : "Losing me"}
        </span>
        <span className="mt-1.5 block text-sm font-medium">
          {positive ? "I'm following and interested" : "I'm lost, bored or drifting"}
        </span>
      </span>
      {selected && (
        <span className="inline-flex shrink-0 items-center gap-1 self-start text-sm font-semibold">
          <Check className="h-4 w-4" aria-hidden="true" /> Your vote
        </span>
      )}
    </button>
  );
};

export default VoteButton;
