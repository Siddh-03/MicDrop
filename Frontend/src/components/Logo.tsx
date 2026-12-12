import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  // "sm" is used in the slim header of the live views.
  size?: "sm" | "md";
}

const Logo = ({ className, size = "md" }: LogoProps) => (
  <span className={cn("inline-flex items-center gap-2", className)}>
    <span
      className={cn(
        "grid place-items-center rounded-md bg-brand text-brand-foreground",
        size === "sm" ? "h-7 w-7" : "h-8 w-8"
      )}
      aria-hidden="true"
    >
      <Mic className={size === "sm" ? "h-4 w-4" : "h-[1.125rem] w-[1.125rem]"} />
    </span>
    <span
      className={cn(
        "font-display font-bold tracking-tight text-foreground",
        size === "sm" ? "text-lg" : "text-xl"
      )}
    >
      MicDrop
    </span>
  </span>
);

export default Logo;
