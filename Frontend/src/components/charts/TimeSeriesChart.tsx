import { useEffect, useMemo, useRef, useState } from "react";
import { formatCountdown } from "@/lib/datetime";
import { cn } from "@/lib/utils";

export interface SeriesPoint {
  // Seconds since the session started.
  t: number;
  // null = nothing to plot at this moment (for example: nobody has voted).
  value: number | null;
  // Extra lines for the tooltip.
  detail?: string[];
}

interface TimeSeriesChartProps {
  points: SeriesPoint[];
  // Accessible name, and what the tooltip calls the value.
  label: string;
  yMax: number;
  formatValue: (value: number) => string;
  height?: number;
  // Horizontal reference line (for example the 40% alert line).
  threshold?: { value: number; label: string };
  // Vertical markers (for example pulse checks), in seconds.
  markers?: { t: number; label: string }[];
  emptyText?: string;
  className?: string;
}

const PAD = { top: 14, right: 16, bottom: 26, left: 40 };

// Evenly spaced, round tick values between 0 and max.
const yTicks = (max: number) => {
  if (max <= 4) return Array.from({ length: max + 1 }, (_, i) => i);
  return [0, max / 2, max];
};

const xTicks = (maxT: number) => {
  const steps = [15, 30, 60, 120, 300, 600, 900, 1800, 3600];
  const step = steps.find((s) => maxT / s <= 6) ?? 7200;
  const ticks: number[] = [];
  for (let t = 0; t <= maxT; t += step) ticks.push(t);
  return ticks;
};

// A single-series line chart over the length of a session: one line, one
// axis, quiet grid, with a crosshair and tooltip on hover or touch.
const TimeSeriesChart = ({
  points,
  label,
  yMax,
  formatValue,
  height = 220,
  threshold,
  markers = [],
  emptyText = "Not enough data yet.",
  className,
}: TimeSeriesChartProps) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width))
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const plotted = useMemo(() => points.filter((p) => p.value !== null), [points]);
  const maxT = Math.max(1, points.length ? points[points.length - 1].t : 1);
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const x = (t: number) => PAD.left + (t / maxT) * innerW;
  const y = (v: number) => PAD.top + innerH - (Math.min(v, yMax) / yMax) * innerH;

  // The line breaks wherever there is no value, instead of faking one.
  const path = useMemo(() => {
    let d = "";
    let pen = false;
    for (const p of points) {
      if (p.value === null) {
        pen = false;
        continue;
      }
      d += `${pen ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.value).toFixed(1)} `;
      pen = true;
    }
    return d.trim();
    // x and y depend on these:
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, width, height, yMax, maxT]);

  const hasEnough = plotted.length >= 2;
  const active = activeIndex !== null ? points[activeIndex] : null;

  const handleMove = (clientX: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || !points.length) return;
    const t = ((clientX - rect.left - PAD.left) / Math.max(1, innerW)) * maxT;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].t - t) < Math.abs(points[best].t - t)) best = i;
    }
    setActiveIndex(best);
  };

  const tooltipLeft = active
    ? Math.min(Math.max(x(active.t), 80), Math.max(80, width - 80))
    : 0;

  return (
    <div ref={wrapRef} className={cn("relative w-full", className)} style={{ height }}>
      {!hasEnough ? (
        <div className="flex h-full items-center rounded-lg border border-dashed px-4 text-sm text-muted-foreground">
          {emptyText}
        </div>
      ) : (
        width > 0 && (
          <>
            <svg
              width={width}
              height={height}
              role="img"
              aria-label={`${label} over the session. Latest: ${formatValue(
                plotted[plotted.length - 1].value as number
              )}.`}
              className="touch-none select-none"
              onMouseMove={(e) => handleMove(e.clientX)}
              onMouseLeave={() => setActiveIndex(null)}
              onTouchStart={(e) => handleMove(e.touches[0].clientX)}
              onTouchMove={(e) => handleMove(e.touches[0].clientX)}
              onTouchEnd={() => setActiveIndex(null)}
            >
              {/* Grid and y axis */}
              {yTicks(yMax).map((tick) => (
                <g key={tick}>
                  <line
                    x1={PAD.left}
                    x2={width - PAD.right}
                    y1={y(tick)}
                    y2={y(tick)}
                    className="stroke-border"
                    strokeWidth={1}
                  />
                  <text
                    x={PAD.left - 8}
                    y={y(tick)}
                    textAnchor="end"
                    dominantBaseline="middle"
                    className="fill-muted-foreground text-[11px] tabular-nums"
                  >
                    {formatValue(tick)}
                  </text>
                </g>
              ))}

              {/* x axis */}
              {xTicks(maxT).map((tick) => (
                <text
                  key={tick}
                  x={x(tick)}
                  y={height - 8}
                  textAnchor={tick === 0 ? "start" : "middle"}
                  className="fill-muted-foreground text-[11px] tabular-nums"
                >
                  {formatCountdown(tick)}
                </text>
              ))}

              {/* Reference line */}
              {threshold && (
                <g>
                  <line
                    x1={PAD.left}
                    x2={width - PAD.right}
                    y1={y(threshold.value)}
                    y2={y(threshold.value)}
                    className="stroke-muted-foreground"
                    strokeWidth={1}
                    strokeDasharray="4 4"
                  />
                  <text
                    x={width - PAD.right}
                    y={y(threshold.value) + 13}
                    textAnchor="end"
                    // A halo in the page colour keeps the label readable where
                    // the series crosses it.
                    paintOrder="stroke"
                    strokeWidth={4}
                    strokeLinejoin="round"
                    className="fill-muted-foreground stroke-background text-[11px]"
                  >
                    {threshold.label}
                  </text>
                </g>
              )}

              {/* Markers */}
              {markers.map((marker, index) => (
                <g key={`${marker.t}-${index}`}>
                  <line
                    x1={x(marker.t)}
                    x2={x(marker.t)}
                    y1={PAD.top}
                    y2={PAD.top + innerH}
                    className="stroke-foreground/40"
                    strokeWidth={1}
                    strokeDasharray="2 3"
                  />
                  <circle
                    cx={x(marker.t)}
                    cy={PAD.top}
                    r={4}
                    className="fill-background stroke-foreground/60"
                    strokeWidth={1.5}
                  >
                    <title>{`${marker.label} at ${formatCountdown(marker.t)}`}</title>
                  </circle>
                </g>
              ))}

              {/* The series */}
              <path
                d={path}
                fill="none"
                className="stroke-brand"
                strokeWidth={1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Hover crosshair */}
              {active && (
                <g>
                  <line
                    x1={x(active.t)}
                    x2={x(active.t)}
                    y1={PAD.top}
                    y2={PAD.top + innerH}
                    className="stroke-foreground/50"
                    strokeWidth={1}
                  />
                  {active.value !== null && (
                    <circle
                      cx={x(active.t)}
                      cy={y(active.value)}
                      r={5}
                      className="fill-brand stroke-background"
                      strokeWidth={2}
                    />
                  )}
                </g>
              )}
            </svg>

            {active && (
              <div
                className="pointer-events-none absolute top-0 z-10 w-40 -translate-x-1/2 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md"
                style={{ left: tooltipLeft }}
              >
                <p className="tabular-nums text-muted-foreground">
                  {formatCountdown(active.t)} in
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums">
                  {active.value === null ? "No votes" : formatValue(active.value)}
                  <span className="ml-1 font-normal text-muted-foreground">
                    {label.toLowerCase()}
                  </span>
                </p>
                {active.detail?.map((line) => (
                  <p key={line} className="tabular-nums text-muted-foreground">
                    {line}
                  </p>
                ))}
              </div>
            )}
          </>
        )
      )}
    </div>
  );
};

export default TimeSeriesChart;
