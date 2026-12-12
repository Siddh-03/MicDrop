import { cn } from "@/lib/utils";
import type { SessionStatus } from "@/lib/session";

const LABELS: Record<SessionStatus, string> = {
  upcoming: "Upcoming",
  active: "Live",
  completed: "Ended",
};

const DOTS: Record<SessionStatus, string> = {
  upcoming: "bg-warning",
  active: "bg-brand",
  completed: "bg-muted-foreground/50",
};

// The dot next to "Live". It pings so a live session is noticed in a list.
export const LiveDot = ({ className }: { className?: string }) => (
  <span className={cn("relative flex h-2 w-2", className)} aria-hidden="true">
    <span className="absolute inline-flex h-full w-full animate-live-ping rounded-full bg-brand" />
    <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
  </span>
);

// Status as plain text with a small coloured dot.
const StatusBadge = ({
  status,
  className,
}: {
  status: SessionStatus;
  className?: string;
}) => (
  <span
    className={cn(
      "inline-flex items-center gap-2 text-sm font-medium",
      status === "completed" ? "text-muted-foreground" : "text-foreground",
      className
    )}
  >
    {status === "active" ? (
      <LiveDot />
    ) : (
      <span
        className={cn("h-2 w-2 rounded-full", DOTS[status])}
        aria-hidden="true"
      />
    )}
    {LABELS[status]}
  </span>
);

export default StatusBadge;
