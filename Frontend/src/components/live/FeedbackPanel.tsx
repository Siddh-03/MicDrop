import { Star } from "lucide-react";
import type { FeedbackSummary } from "@/lib/session";
import { cn } from "@/lib/utils";

// The optional detail behind the votes: why people are drifting, and how the
// engaged ones rate the talk.
const FeedbackPanel = ({ feedback }: { feedback: FeedbackSummary | null }) => {
  const issues = Object.entries(feedback?.issues ?? {}).sort(
    (a, b) => b[1] - a[1]
  );
  const maxIssue = issues.length ? issues[0][1] : 0;
  const average = feedback?.averageRating ?? null;
  const ratingCount = feedback?.ratingCount ?? 0;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="surface p-5" aria-labelledby="issues-heading">
        <h3 id="issues-heading" className="eyebrow">
          Why people are drifting
        </h3>
        {issues.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nothing reported. When someone taps "Losing me" they can say why,
            and it shows up here.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {issues.map(([issue, count]) => (
              <li key={issue}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-medium">{issue}</span>
                  <span className="font-display text-lg font-bold tabular-nums text-losing">
                    {count}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-losing transition-all duration-500"
                    style={{ width: `${(count / maxIssue) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="surface p-5" aria-labelledby="rating-heading">
        <h3 id="rating-heading" className="eyebrow">
          Rating from engaged listeners
        </h3>
        {average === null ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No ratings yet. People who tap "Engaged" can add a star rating.
          </p>
        ) : (
          <div className="mt-3">
            <div className="flex items-end gap-3">
              <span className="font-display text-5xl font-extrabold tabular-nums">
                {average.toFixed(1)}
              </span>
              <div className="pb-1.5">
                <div
                  className="flex gap-0.5"
                  role="img"
                  aria-label={`${average.toFixed(1)} out of 5 stars`}
                >
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={cn(
                        "h-5 w-5",
                        star <= Math.round(average)
                          ? "fill-warning text-warning"
                          : "text-muted-foreground/40"
                      )}
                    />
                  ))}
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {ratingCount} {ratingCount === 1 ? "rating" : "ratings"}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default FeedbackPanel;
