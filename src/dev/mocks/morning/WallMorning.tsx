import type { ReactNode } from "react";
import { Mic } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, Empty } from "@/features/display/parts";
import { cn } from "@/lib/utils";

import { downLine, hhmm, missedLine, waitingLine, waitingTitle } from "./model";
import type { Morning } from "./useMorning";

interface WallRowProps {
  label: string;
  tone?: "warn" | "err";
  detail?: string | null;
  large?: boolean;
  children: ReactNode;
}

function WallRow({ label, tone, detail, large, children }: WallRowProps) {
  return (
    <div
      data-fit
      className="grid w-full items-baseline border-t border-line py-2 first:border-t-0 landscape:grid-cols-[6.25rem_minmax(0,1fr)] landscape:gap-x-3 landscape:py-2.5 [@media(max-height:500px)]:py-1"
    >
      <span
        className={cn("truncate text-body text-ink-2", /^\d/.test(label) && "font-mono", tone === "warn" && "text-warn", tone === "err" && "text-err")}
      >
        {label}
        {detail && !large && <span className="font-sans text-ink-2 landscape:hidden"> · {detail}</span>}
      </span>
      <span className={cn("line-clamp-2 text-ink [@media(max-height:500px)]:line-clamp-1", large ? "text-d-far" : "text-d-row")}>
        {children}
        {detail && !large && <span className="text-ink-2 portrait:hidden"> · {detail}</span>}
      </span>
      {detail && large && <span className="line-clamp-1 text-d-row text-ink-2 landscape:col-start-2 landscape:line-clamp-2 [@media(max-height:500px)]:line-clamp-1">{detail}</span>}
    </div>
  );
}

const ORDER = ["First", "Then", "Then"];

function WallLines({ morning }: { morning: Morning }) {
  const { lines, priorities, status } = morning;
  if (status === "loading") return <Empty>Loading…</Empty>;
  if (status === "error" || !lines) {
    return (
      <>
        <Empty>Couldn't load today's lines. Sazed didn't answer.</Empty>
        <Button variant="outline" className="h-11 text-body" disabled={morning.trying} onClick={() => void morning.load()}>
          Try again
        </Button>
      </>
    );
  }
  const missed = missedLine(lines.brief);
  const [dated, ...later] = lines.dated;
  return (
    <>
      {lines.down.length > 0 && (
        <WallRow label="Down" tone="err">
          {downLine(lines.down).title}
        </WallRow>
      )}
      {lines.unknown && (
        <WallRow label="Check" tone="warn">
          {lines.unknown}
        </WallRow>
      )}
      {lines.waiting.length > 0 && (
        <WallRow label="Answer" tone="warn">
          {lines.waiting.length === 1 ? waitingTitle(lines.waiting[0]) : waitingLine(lines.waiting).title}
        </WallRow>
      )}
      {priorities.length === 0 && <Empty>Nothing is lined up for today.</Empty>}
      {priorities.map((priority, i) => (
        <WallRow
          key={priority.key}
          label={ORDER[i]}
          large={i === 0}
          detail={i === 0 && priority.nextStep ? `${priority.why}. ${priority.nextStep}` : priority.why}
        >
          {priority.title}
        </WallRow>
      ))}
      {dated && (
        <WallRow label={dated.clock} detail={later.length > 0 ? `${later.length} more today` : dated.note}>
          {dated.line}
        </WallRow>
      )}
      <WallRow label="Missed" tone={missed.failed > 0 ? "err" : undefined}>
        {missed.title}
      </WallRow>
    </>
  );
}

export function WallMorning({ morning }: { morning: Morning }) {
  return (
    <div className="flex h-full min-h-0 flex-col gap-4 bg-bg px-6 pt-8 pb-5 text-ink select-none landscape:grid landscape:grid-cols-[19rem_minmax(0,1fr)] landscape:gap-10 landscape:px-12 landscape:py-6 [@media(max-height:500px)]:grid-cols-[13rem_minmax(0,1fr)]">
      <div className="flex min-h-0 flex-none flex-col">
        <div className="leading-[0.9] font-extralight tracking-[-0.04em] tabular-nums" style={{ fontSize: "min(20vh, 14vw, 8rem)" }}>
          {hhmm(morning.now.toISOString())}
        </div>
        <div className="mt-2 text-d-row text-ink-2">
          {morning.now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
        </div>
        <Button variant="outline" className="mt-auto h-14 gap-2.5 rounded-full bg-surface text-d-row font-normal text-ink-2 portrait:hidden">
          <Mic className="size-6 text-primary" aria-hidden="true" />
          Tap to talk
        </Button>
      </div>
      <Card title="Today" className="flex-1">
        <WallLines morning={morning} />
      </Card>
      <Button variant="outline" className="h-14 flex-none gap-2.5 rounded-full bg-surface text-d-row font-normal text-ink-2 landscape:hidden">
        <Mic className="size-6 text-primary" aria-hidden="true" />
        Tap to talk
      </Button>
    </div>
  );
}
