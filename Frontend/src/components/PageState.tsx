import { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

// Full-height centred loader used while a page fetches its data.
export const PageLoader = ({ label = "Loading..." }: { label?: string }) => (
  <div
    className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground"
    role="status"
    aria-live="polite"
  >
    <Loader2 className="h-7 w-7 animate-spin text-primary" />
    <p className="text-sm">{label}</p>
  </div>
);

interface MessageStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  children?: ReactNode;
  tone?: "default" | "error";
  className?: string;
}

// Centred icon + message + actions. Used for empty, error and "done" states.
export const MessageState = ({
  icon,
  title,
  description,
  children,
  tone = "default",
  className,
}: MessageStateProps) => (
  <div
    className={cn(
      "mx-auto flex max-w-md flex-col items-center px-6 py-12 text-center animate-rise",
      className
    )}
  >
    <div
      className={cn(
        "mb-5 grid h-14 w-14 place-items-center rounded-2xl [&_svg]:h-7 [&_svg]:w-7",
        tone === "error"
          ? "bg-losing/15 text-losing"
          : "bg-primary/15 text-primary"
      )}
    >
      {icon}
    </div>
    <h2 className="text-2xl font-bold">{title}</h2>
    {description && (
      <p className="mt-2 text-muted-foreground">{description}</p>
    )}
    {children && (
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>
    )}
  </div>
);
