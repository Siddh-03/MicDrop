import { cn } from "@/lib/utils";
import { ALERT_THRESHOLD, Engagement, levelTextClass } from "@/lib/session";

interface EngagementGaugeProps {
  engagement: Engagement;
  className?: string;
}

const RADIUS = 86;
const ARC_LENGTH = Math.PI * RADIUS;

// Position of the alert threshold on the arc (0% is left, 100% is right).
const markAngle = Math.PI * (1 - ALERT_THRESHOLD / 100);
const MARK = {
  x1: 100 + (RADIUS - 11) * Math.cos(markAngle),
  y1: 100 - (RADIUS - 11) * Math.sin(markAngle),
  x2: 100 + (RADIUS + 11) * Math.cos(markAngle),
  y2: 100 - (RADIUS + 11) * Math.sin(markAngle),
};

// Half-circle gauge with the engagement score in the middle. The number is
// sized to be read from across a room.
const EngagementGauge = ({ engagement, className }: EngagementGaugeProps) => {
  const { percent, level } = engagement;
  const filled = percent === null ? 0 : (percent / 100) * ARC_LENGTH;

  return (
    <div
      className={cn("relative mx-auto w-full max-w-md", className)}
      role="img"
      aria-label={
        percent === null
          ? "Engagement: no votes yet"
          : `Engagement ${percent} percent`
      }
    >
      <svg viewBox="0 0 200 112" className="w-full overflow-visible">
        <path
          d="M 14 100 A 86 86 0 0 1 186 100"
          fill="none"
          strokeWidth="14"
          strokeLinecap="round"
          className="stroke-muted"
        />
        <path
          d="M 14 100 A 86 86 0 0 1 186 100"
          fill="none"
          strokeWidth="14"
          strokeLinecap="round"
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
          strokeWidth="2"
          strokeLinecap="round"
          className="stroke-foreground/50"
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        <span
          className={cn(
            "font-display text-7xl font-extrabold leading-none tabular-nums sm:text-8xl",
            levelTextClass[level]
          )}
        >
          {percent === null ? "--" : percent}
          {percent !== null && <span className="text-4xl sm:text-5xl">%</span>}
        </span>
      </div>
    </div>
  );
};

export default EngagementGauge;
