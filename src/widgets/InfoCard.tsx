import { cn } from "@/lib/utils";

import { CardFrame } from "./card/frame";
import { Dot, StackedMeter, TONE_TEXT, type Tone } from "./card/marks";

type InfoTone = "normal" | "ok" | "attention" | "problem";

interface InfoStat {
  label: string;
  value: string;
  tone?: InfoTone | null;
  value_num?: number | null;
  max?: number | null;
}

interface InfoRow {
  label: string;
  value?: string | null;
  tone?: InfoTone | null;
}

interface InfoCardProps {
  title: string;
  subtitle?: string | null;
  stats?: InfoStat[] | null;
  rows?: InfoRow[] | null;
  note?: string | null;
}

const CARD_TONE: Record<InfoTone, Tone | null> = { normal: null, ok: "ok", attention: "warn", problem: "err" };

// A longer value takes its own line under the label, left-aligned, rather than a ragged right column.
const SHORT_VALUE = 40;

const toneOf = (tone?: InfoTone | null): Tone | null => CARD_TONE[tone ?? "normal"];

/** A stat's bar share, or null unless both value_num and a positive max are set. */
export function statShare(stat: Pick<InfoStat, "value_num" | "max">): number | null {
  if (stat.value_num == null || !(stat.max != null && stat.max > 0)) return null;
  return Math.max(0, Math.min(1, stat.value_num / stat.max));
}

/** The general-purpose card: a model fills these fields when no fixed card fits. */
export function InfoCard({ title, subtitle, stats, rows, note }: InfoCardProps) {
  const dotted = rows?.some((r) => toneOf(r.tone) != null) ?? false;
  return (
    <CardFrame>
      <div title={title} className={cn("line-clamp-2 text-title font-medium [overflow-wrap:anywhere] text-card-ink", subtitle ? "mb-0.5" : "mb-2.5")}>
        {title}
      </div>
      {subtitle && (
        <div title={subtitle} className="mb-2.5 truncate text-caption [overflow-wrap:anywhere] text-card-ink-3">
          {subtitle}
        </div>
      )}

      {stats && stats.length > 0 && (
        <div className="mb-2 grid grid-cols-[repeat(auto-fit,minmax(64px,1fr))] gap-2">
          {stats.map((stat, i) => {
            const tone = toneOf(stat.tone);
            const share = statShare(stat);
            return (
              <div key={i} data-stat={stat.label} className="min-w-0">
                <div title={stat.value} className={cn("truncate font-mono text-heading font-medium tabular-nums", tone ? TONE_TEXT[tone] : "text-card-ink")}>
                  {stat.value}
                </div>
                <div title={stat.label} className="line-clamp-2 text-caption [overflow-wrap:anywhere] text-card-ink-3">
                  {stat.label}
                </div>
                {share != null && (
                  <div data-meter={share.toFixed(3)} className="mt-1">
                    <StackedMeter parts={[{ share: Math.max(0.01, share), tone: tone ?? "info" }]} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {rows?.map((row, i) => {
        const tone = toneOf(row.tone);
        return (
          <div
            key={i}
            data-row={row.label}
            className={cn("flex min-w-0 flex-wrap items-baseline gap-x-2.5 py-[5px]", i > 0 && "border-t border-card-line")}
          >
            {dotted && (
              <span className="mt-1.5 flex-none self-start leading-none">
                {tone ? <Dot tone={tone} /> : <span aria-hidden="true" className="inline-block size-2 rounded-full border-[1.5px] border-card-ink-3" />}
              </span>
            )}
            <span title={row.label} className={cn("line-clamp-2 min-w-[140px] flex-1 [overflow-wrap:anywhere]", tone && tone !== "ok" && TONE_TEXT[tone])}>
              {row.label}
            </span>
            {row.value && (
              <span
                title={row.value}
                className={cn(
                  "line-clamp-2 min-w-0 text-caption [overflow-wrap:anywhere] text-card-ink-3",
                  row.value.length > SHORT_VALUE ? cn("basis-full", dotted && "pl-[18px]") : "ml-auto max-w-full text-right"
                )}
              >
                {row.value}
              </span>
            )}
          </div>
        );
      })}

      {note && (
        <div title={note} className="line-clamp-2 pt-1.5 text-caption [overflow-wrap:anywhere] text-card-ink-3">
          {note}
        </div>
      )}
    </CardFrame>
  );
}
