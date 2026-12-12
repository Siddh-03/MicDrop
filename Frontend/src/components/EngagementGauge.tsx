import { cn } from "@/lib/utils";
import { ALERT_THRESHOLD, Engagement, levelTextClass } from "@/lib/session";

interface EngagementGaugeProps {
  engagement: Engagement;
  // "stage" is the speaker's live view: sized to be read from across a room.
  size?: "default" | "stage";
  className?: string;
}

const RADIUS = 86;
const ARC_LENGTH = Math.PI * RADIUS;

// Position of the alert threshold on the arc (0% is left, 100% is right).
const markAngle = Math.PI * (1 - ALERT_THRESHOLD / 100);
const MARK = {
  x1: 100 + (RADIUS - 12) * Math.cos(markAngle),
  y1: 100 - (RADIUS - 12) * Math.sin(markAngle),
  x2: 100 + (RADIUS + 12) * Math.cos(markAngle),
  y2: 100 - (RADIUS + 12) * Math.sin(markAngle),
};

// Half-circle gauge with the engagement score in the middle.
const EngagementGauge = ({
  engagement,
  size = "default",
  className,
}: EngagementGaugeProps) => {
  const { percent, level } = engagement;
  const filled = percent === null ? 0 : (percent / 100) * ARC_LENGTH;
  const stage = size === "stage";

  return (
    <div
      className={cn(
        "relative w-full",
        stage ? "max-w-2xl" : "max-w-sm",
        className
      )}
      role="img"
      aria-label={
        percent === null
          ? "Engagement: no votes yet"
          : `Engagement ${percent} percent`
      }
    >
      <svg viewBox="0 0 200 104" className="w-full overflow-visible">
        <path
          d="M 14 100 A 86 86 0 0 1 186 100"
          fill="none"
          strokeWidth="10"
          className="stroke-accent"
        />
        <path
          d="M 14 100 A 86 86 0 0 1 186 100"
          fill="none"
          strokeWidth="10"
          stroke="currentColor"
          strokeDasharray={`${filled} ${ARC_LENGTH}`}
          className={cn(
            "transition-[stroke-dasharray,color] duration-700 ease-out",
            levelTextClass[level],
            percent === null && "opacity-0"
          )}
        />
        {/* Tick at 40%: below this mark the alert fires. */}
        <line
          x1={MARK.x1}
          y1={MARK.y1}
          x2={MARK.x2}
          y2={MARK.y2}
          strokeWidth="1.5"
          className="stroke-foreground"
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex justify-center">
        <span
          className={cn(
            "font-display font-extrabold leading-[0.8] tracking-tight tabular-nums",
            stage
              ? "text-[5.5rem] sm:text-[9rem] lg:text-[11rem]"
              : "text-7xl sm:text-8xl",
            levelTextClass[level]
          )}
        >
          {percent === null ? "--" : percent}
          {percent !== null && (
            <span className={stage ? "text-[0.45em]" : "text-[0.5em]"}>%</span>
          )}
        </span>
      </div>
    </div>
  );
};

export default EngagementGauge;
