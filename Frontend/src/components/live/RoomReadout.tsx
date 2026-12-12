import { ThumbsDown, ThumbsUp } from "lucide-react";
import EngagementGauge from "@/components/EngagementGauge";
import { getEngagement, levelTextClass } from "@/lib/session";
import { cn } from "@/lib/utils";

interface RoomReadoutProps {
  positive: number;
  negative: number;
  // "stage" is the speaker's live view: everything is larger.
  size?: "default" | "stage";
  // The one-line advice under the verdict.
  showHint?: boolean;
  className?: string;
}

// The read of the room: the gauge, a one-line verdict, and the split between
// the two votes. The speaker's live view and the examples on the landing page
// both use it.
const RoomReadout = ({
  positive,
  negative,
  size = "default",
  showHint = true,
  className,
}: RoomReadoutProps) => {
  const engagement = getEngagement(positive, negative);
  const total = positive + negative;
  const stage = size === "stage";

  return (
    <div className={className}>
      <EngagementGauge engagement={engagement} size={size} className="mx-auto" />
      <p
        className={cn(
          "mt-5 text-center font-display font-bold",
          stage ? "text-2xl sm:text-4xl" : "text-xl",
          levelTextClass[engagement.level]
        )}
      >
        {engagement.label}
      </p>
      {showHint && (
        <p
          className={cn(
            "mx-auto mt-1 max-w-md text-center text-muted-foreground",
            !stage && "text-sm"
          )}
        >
          {engagement.hint}
        </p>
      )}

      <div
        className={cn(
          "mt-6 flex overflow-hidden rounded-sm bg-accent",
          stage ? "h-5" : "h-3"
        )}
        aria-hidden="true"
      >
        {total > 0 && (
          <>
            <div
              className="bg-engaged transition-[width] duration-700"
              style={{ width: `${(positive / total) * 100}%` }}
            />
            <div
              className="bg-losing transition-[width] duration-700"
              style={{ width: `${(negative / total) * 100}%` }}
            />
          </>
        )}
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-4">
        <p className="inline-flex items-center gap-2 font-semibold text-engaged">
          <ThumbsUp className={stage ? "h-6 w-6" : "h-4 w-4"} aria-hidden="true" />
          <span
            className={cn(
              "font-display font-extrabold tabular-nums",
              stage ? "text-4xl" : "text-2xl"
            )}
          >
            {positive}
          </span>
          Engaged
        </p>
        <p className="inline-flex items-center gap-2 font-semibold text-losing">
          Losing me
          <span
            className={cn(
              "font-display font-extrabold tabular-nums",
              stage ? "text-4xl" : "text-2xl"
            )}
          >
            {negative}
          </span>
          <ThumbsDown className={stage ? "h-6 w-6" : "h-4 w-4"} aria-hidden="true" />
        </p>
      </div>
    </div>
  );
};

export default RoomReadout;
