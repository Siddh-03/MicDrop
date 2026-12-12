import { REACTIONS, ReactionKey } from "@/lib/session";

export interface FloatingReaction {
  id: number;
  key: ReactionKey;
  // Horizontal position in percent.
  left: number;
}

const emojiOf = (key: string) =>
  REACTIONS.find((reaction) => reaction.key === key)?.emoji ?? "👏";

// Emoji drifting up over the gauge as the audience reacts.
export const ReactionFloaters = ({ items }: { items: FloatingReaction[] }) => (
  <div
    className="pointer-events-none absolute inset-0 overflow-hidden"
    aria-hidden="true"
  >
    {items.map((item) => (
      <span
        key={item.id}
        className="absolute bottom-6 animate-float-up text-4xl"
        style={{ left: `${item.left}%` }}
      >
        {emojiOf(item.key)}
      </span>
    ))}
  </div>
);

// Running totals per reaction.
export const ReactionTotals = ({
  totals,
  compact = false,
}: {
  totals: Record<string, number>;
  // Small label instead of a section heading (the speaker's side column).
  compact?: boolean;
}) => {
  const sum = REACTIONS.reduce((acc, r) => acc + (totals[r.key] || 0), 0);
  return (
    <div>
      <h3
        className={
          compact ? "label font-sans tracking-normal" : "text-lg font-bold"
        }
      >
        Reactions
      </h3>
      {sum === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          None yet. The audience can send applause and other reactions with one
          tap.
        </p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {REACTIONS.map(({ key, emoji, label }) => (
            <li key={key} className="flex items-center gap-1.5" title={label}>
              <span className="text-2xl" aria-hidden="true">
                {emoji}
              </span>
              <span className="sr-only">{label}:</span>
              <span className="font-display text-xl font-bold tabular-nums">
                {totals[key] || 0}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
