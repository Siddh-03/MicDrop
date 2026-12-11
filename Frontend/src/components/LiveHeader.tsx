import { ReactNode } from "react";
import { Link } from "react-router-dom";
import Logo from "@/components/Logo";
import { ThemeToggle } from "@/components/theme-toggle";

interface LiveHeaderProps {
  // Where the logo links to ("/dashboard" for speakers, "/" for the audience).
  homePath: string;
  title?: string;
  children?: ReactNode;
}

// Slim header for the live views. It replaces the main navigation so nothing
// distracts from the session itself.
const LiveHeader = ({ homePath, title, children }: LiveHeaderProps) => (
  <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
    <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 sm:px-6">
      <Link to={homePath} className="shrink-0 rounded-lg" aria-label="MicDrop home">
        <Logo size="sm" />
      </Link>
      {title && (
        <p className="min-w-0 flex-1 truncate border-l border-border pl-3 text-sm font-medium text-muted-foreground">
          {title}
        </p>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {children}
        <ThemeToggle />
      </div>
    </div>
  </header>
);

export default LiveHeader;
