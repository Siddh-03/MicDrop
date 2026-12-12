import { Check } from "lucide-react";
import { ISSUE_OPTIONS } from "@/lib/session";
import { cn } from "@/lib/utils";

interface ReasonListProps {
  selected: string[];
  onToggle: (issue: string) => void;
}

// The optional reasons behind a "Losing me" vote, as plain checkable rows.
const ReasonList = ({ selected, onToggle }: ReasonListProps) => (
  <ul className="border-t">
    {ISSUE_OPTIONS.map((issue) => {
      const active = selected.includes(issue);
      return (
        <li key={issue} className="border-b">
          <button
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(issue)}
            className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-base font-medium"
          >
            <span
              className={cn(
                "grid h-5 w-5 shrink-0 place-items-center rounded-sm border",
                active
                  ? "border-foreground bg-foreground text-background"
                  : "border-input"
              )}
              aria-hidden="true"
            >
              {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
            </span>
            {issue}
          </button>
        </li>
      );
    })}
  </ul>
);

export default ReasonList;
