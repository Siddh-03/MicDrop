import { cn } from "@/lib/utils";
import type { SessionStatus } from "@/lib/session";

const LABELS: Record<SessionStatus, string> = {
  upcoming: "Upcoming",
  active: "Live",
  completed: "Completed",
};

const STYLES: Record<SessionStatus, string> = {
  upcoming: "bg-warning/15 text-warning border-warning/30",
  active: "bg-losing/15 text-losing border-losing/30",
  completed: "bg-muted text-muted-foreground border-border",
};

export const LiveDot = ({ className }: { className?: string }) => (
  <span className={cn("relative flex h-2 w-2", className)} aria-hidden="true">
    <span className="absolute inline-flex h-full w-full rounded-full bg-losing animate-live-ping" />
    <span className="relative inline-flex h-2 w-2 rounded-full bg-losing" />
  </span>
);

const StatusBadge = ({
  status,
  className,
}: {
  status: SessionStatus;
  className?: string;
}) => (
  <span
    className={cn(
      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
      STYLES[status],
      className
    )}
  >
    {status === "active" && <LiveDot />}
    {LABELS[status]}
  </span>
);

export default StatusBadge;
