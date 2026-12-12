import { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Loader shown while a page fetches its data.
export const PageLoader = ({ label = "Loading..." }: { label?: string }) => (
  <div
    className="flex min-h-[60vh] items-center justify-center gap-3 text-muted-foreground"
    role="status"
    aria-live="polite"
  >
    <Loader2 className="h-5 w-5 animate-spin" />
    <p className="text-sm">{label}</p>
  </div>
);

interface MessageStateProps {
  title: string;
  description?: string;
  children?: ReactNode;
  tone?: "default" | "error";
  className?: string;
}

// A plain message with its actions. Used for empty, error and "done" states.
export const MessageState = ({
  title,
  description,
  children,
  tone = "default",
  className,
}: MessageStateProps) => (
  <div className={cn("mx-auto w-full max-w-xl px-4 py-14 sm:px-6", className)}>
    <div
      className={cn(
        "border-l-2 pl-5",
        tone === "error" ? "border-losing" : "border-foreground"
      )}
    >
      <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
      {description && (
        <p className="mt-2 max-w-prose text-muted-foreground">{description}</p>
      )}
    </div>
    {children && <div className="mt-6 flex flex-wrap gap-3 pl-5">{children}</div>}
  </div>
);
