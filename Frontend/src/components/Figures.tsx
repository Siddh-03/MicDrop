import { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface Figure {
  label: string;
  value: ReactNode;
  detail?: string;
  valueClass?: string;
}

interface FiguresProps {
  items: Figure[];
  // Columns from tablet width up. Phones always get two.
  columns?: 3 | 4;
  className?: string;
  "aria-label"?: string;
}

// A plain ledger of key figures: label, number, optional note.
const Figures = ({ items, columns = 4, className, ...props }: FiguresProps) => (
  <dl
    className={cn(
      "grid grid-cols-2 gap-x-6 border-t",
      columns === 3 ? "md:grid-cols-3" : "md:grid-cols-4",
      className
    )}
    {...props}
  >
    {items.map((item) => (
      <div key={item.label} className="border-b py-4">
        <dt className="label">{item.label}</dt>
        <dd
          className={cn(
            "mt-1 font-display text-4xl font-extrabold leading-none tabular-nums",
            item.valueClass
          )}
        >
          {item.value}
        </dd>
        {item.detail && (
          <dd className="mt-1.5 text-sm text-muted-foreground">{item.detail}</dd>
        )}
      </div>
    ))}
  </dl>
);

export default Figures;
