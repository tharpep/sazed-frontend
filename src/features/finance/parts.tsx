import { Line, LineChart, YAxis } from "recharts";

import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
export interface SeriesPoint {
  date: string;
  value: number;
}

/** Outlined amber ring: this row has something waiting in To check. */
export function CheckRing() {
  return <span className="block size-2.5 shrink-0 rounded-full border-[1.5px] border-warn" role="img" aria-label="Needs a check" />;
}

/** Dashed amber ring: this figure is older than its feed promises. */
export function StaleRing() {
  return (
    <span className="block size-2.5 shrink-0 rounded-full border-[1.5px] border-dashed border-warn" role="img" aria-label="Older than usual" />
  );
}

export function inDays(n: number): string {
  return n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
}

export function inDaysShort(n: number): string {
  return n === 0 ? "today" : `${n} d`;
}

const SPARK_CONFIG = { value: { label: "Balance", color: "var(--color-ink-2)" } } satisfies ChartConfig;

interface DotProps {
  cx?: number;
  cy?: number;
  index?: number;
}

/** A Recharts dot renderer that draws only the last point. */
export function lastDot(lastIndex: number, r: number) {
  return function LastDot({ cx, cy, index }: DotProps) {
    if (index !== lastIndex || cx === undefined || cy === undefined) return <g key={index} />;
    return <circle key={index} cx={cx} cy={cy} r={r} fill="var(--color-ink)" />;
  };
}

/** A one-figure history draws as a dashed stub ending in a dot, so it does not look like a flat trend. */
export function Spark({ points, className }: { points: SeriesPoint[]; className?: string }) {
  const one = points.length === 1;
  const data = one ? [points[0], points[0]] : points;
  return (
    <ChartContainer
      config={SPARK_CONFIG}
      initialDimension={{ width: 32, height: 24 }}
      className={cn("aspect-auto h-6 w-8 shrink-0 md:w-30", className)}
      aria-hidden="true"
    >
      <LineChart data={data} margin={{ top: 3, right: 3, bottom: 3, left: 2 }}>
        <YAxis hide domain={["dataMin", "dataMax"]} />
        <Line
          dataKey="value"
          type="linear"
          isAnimationActive={false}
          stroke={one ? "var(--color-line)" : "var(--color-value)"}
          strokeWidth={1.4}
          strokeDasharray={one ? "2 3" : undefined}
          dot={lastDot(data.length - 1, 2.4)}
          activeDot={false}
        />
      </LineChart>
    </ChartContainer>
  );
}
