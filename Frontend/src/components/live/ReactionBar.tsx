import { useRef, useState } from "react";
import { REACTIONS, ReactionKey } from "@/lib/session";
import { cn } from "@/lib/utils";

// Matches the server's rate limit: one reaction every 700 ms per person.
const COOLDOWN_MS = 750;

// Row of emoji buttons for the audience. One tap sends the reaction.
const ReactionBar = ({ onReact }: { onReact: (key: ReactionKey) => void }) => {
  const [lastSent, setLastSent] = useState<ReactionKey | null>(null);
  const lastAt = useRef(0);

  const send = (key: ReactionKey) => {
    const now = Date.now();
    if (now - lastAt.current < COOLDOWN_MS) return;
    lastAt.current = now;
    onReact(key);
    setLastSent(key);
    setTimeout(
      () => setLastSent((current) => (current === key ? null : current)),
      COOLDOWN_MS
    );
  };

  return (
    <div
      className="flex items-center justify-between gap-1.5"
      role="group"
      aria-label="Send a reaction to the speaker"
    >
      {REACTIONS.map(({ key, emoji, label }) => (
        <button
          key={key}
          type="button"
          onClick={() => send(key)}
          aria-label={label}
          title={label}
          className={cn(
            "grid h-12 flex-1 place-items-center rounded-2xl border bg-card text-2xl transition-transform duration-150 active:scale-90",
            lastSent === key && "-translate-y-1.5 scale-110 border-primary"
          )}
        >
          <span aria-hidden="true">{emoji}</span>
        </button>
      ))}
    </div>
  );
};

export default ReactionBar;
