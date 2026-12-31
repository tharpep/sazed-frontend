import { useIsMobile } from "@/hooks/useIsMobile";
import { ListSection } from "@/components/system";
import { Button } from "@/components/ui/button";
import { BackRow } from "@/features/returns/BackRow";
import { cn } from "@/lib/utils";

import { secondLine } from "./morning";
import { RestInOne } from "./MorningRest";
import {
  DatedRow,
  DownRow,
  EmptyMorning,
  LoadFailed,
  LoadingLines,
  MissedRow,
  MissingRow,
  PriorityRow,
  SwapNote,
  TAP_CLASS,
  WaitingRow,
} from "./MorningRows";
import { MorningSide } from "./MorningSide";
import { localDay } from "./swaps";
import { PLACE, priorityPage, type Open } from "./targets";
import type { Morning } from "./useMorning";

interface LinesProps {
  morning: Morning;
  onOpen: Open;
}

const COLUMN_CLASS = "flex w-full max-w-[680px] flex-col gap-3 px-4 pt-4 pb-[calc(1.5rem+var(--capture-space,0px))] desk:max-w-[1344px] desk:px-8 desk:pt-6";

const hasAlerts = ({ lines }: Morning) =>
  lines !== null && (lines.down.length > 0 || lines.waiting.length > 0 || lines.missing.services !== null || lines.missing.waiting !== null);

function Alerts({ morning, onOpen }: LinesProps) {
  return (
    <>
      <DownRow morning={morning} onOpen={onOpen} />
      <MissingRow morning={morning} source="services" />
      <WaitingRow morning={morning} onOpen={onOpen} />
      <MissingRow morning={morning} source="waiting" />
    </>
  );
}

const Returned = ({ morning, onOpen }: LinesProps) => (
  <BackRow state={morning.back} today={localDay(morning.now)} onOpen={() => onOpen({ kind: "back" })} />
);

function FirstPriority({ morning, onOpen }: LinesProps) {
  const [first] = morning.priorities;
  if (!first) return <EmptyMorning morning={morning} />;
  return (
    <section aria-label="First priority" className="flex h-[158px] flex-col gap-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-col gap-1">
        <h1 className="line-clamp-2 text-heading font-medium text-ink">{first.title}</h1>
        <p className="truncate text-body text-ink-2">{secondLine(first)}</p>
      </div>
      <div className="mt-auto flex gap-2">
        <Button
          variant={morning.lines?.waiting.length ? "outline" : "default"}
          className={cn(TAP_CLASS, "min-w-36")}
          onClick={() => onOpen(priorityPage(first))}
        >
          Open {PLACE[first.kind]}
        </Button>
        {morning.next && (
          <Button
            variant="outline"
            className={TAP_CLASS}
            disabled={morning.swapping}
            aria-label={`Swap: ${first.title}`}
            onClick={() => morning.swap(first.key)}
          >
            Swap
          </Button>
        )}
      </div>
    </section>
  );
}

function PhoneLines({ morning, onOpen }: LinesProps) {
  return (
    <>
      {morning.status === "loading" ? (
        <LoadingLines first="h-[104px]" />
      ) : (
        <>
          {morning.priorities.length === 0 && <EmptyMorning morning={morning} />}
          <ListSection>
            <Alerts morning={morning} onOpen={onOpen} />
            {morning.priorities.map((_, i) => (
              <PriorityRow key={i} morning={morning} onOpen={onOpen} index={i} slot={i === 0 ? "first" : "small"} />
            ))}
            <MissingRow morning={morning} source="priorities" />
            <DatedRow morning={morning} onOpen={onOpen} />
            <Returned morning={morning} onOpen={onOpen} />
            <MissedRow morning={morning} onOpen={onOpen} />
          </ListSection>
        </>
      )}
      <SwapNote morning={morning} />
      {morning.status === "ready" && <RestInOne morning={morning} onOpen={onOpen} />}
    </>
  );
}

function DesktopLines({ morning, onOpen }: LinesProps) {
  return (
    <div className="grid items-start gap-x-8 gap-y-3 @[760px]:grid-cols-[minmax(0,1fr)_280px] @[1000px]:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-3">
        {morning.status === "loading" ? (
          <LoadingLines first="h-[158px]" />
        ) : (
          <>
            {hasAlerts(morning) && (
              <ListSection>
                <Alerts morning={morning} onOpen={onOpen} />
              </ListSection>
            )}
            <FirstPriority morning={morning} onOpen={onOpen} />
            <ListSection>
              {morning.priorities.slice(1).map((_, i) => (
                <PriorityRow key={i} morning={morning} onOpen={onOpen} index={i + 1} slot="small" />
              ))}
              <MissingRow morning={morning} source="priorities" />
              <DatedRow morning={morning} onOpen={onOpen} />
              <Returned morning={morning} onOpen={onOpen} />
              <MissedRow morning={morning} onOpen={onOpen} />
            </ListSection>
          </>
        )}
        <SwapNote morning={morning} />
      </div>
      {morning.status === "ready" && <MorningSide morning={morning} onOpen={onOpen} />}
    </div>
  );
}

export function MorningLines({ morning, onOpen }: LinesProps) {
  const isMobile = useIsMobile();
  const Lines = isMobile ? PhoneLines : DesktopLines;
  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto">
      <div className={COLUMN_CLASS}>
        {morning.status === "error" ? <LoadFailed morning={morning} /> : <Lines morning={morning} onOpen={onOpen} />}
      </div>
    </div>
  );
}
