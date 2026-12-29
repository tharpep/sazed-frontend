import { useIsMobile } from "@/hooks/useIsMobile";
import { ListSection } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { PLACE, type OpenPanel } from "./panel";
import { DesktopSide } from "./DesktopSide";
import { RestInFolds, RestInOne } from "./rest";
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
} from "./rows";
import { secondLine } from "./model";
import type { Morning } from "./useMorning";

export type Version = "a" | "b" | "h";

interface VersionProps {
  morning: Morning;
  onOpen: OpenPanel;
}

const COLUMN_CLASS = "flex w-full max-w-[680px] flex-col gap-3 px-4 pt-4 pb-6 desk:px-8 desk:pt-6";

const hasAlerts = ({ lines }: Morning) =>
  lines !== null && (lines.down.length > 0 || lines.waiting.length > 0 || lines.missing.services !== null || lines.missing.waiting !== null);

function Alerts({ morning, onOpen }: VersionProps) {
  return (
    <>
      <DownRow morning={morning} onOpen={onOpen} />
      <MissingRow morning={morning} source="services" />
      <WaitingRow morning={morning} onOpen={onOpen} />
      <MissingRow morning={morning} source="waiting" />
    </>
  );
}

function VersionA({ morning, onOpen }: VersionProps) {
  if (morning.status === "error") return <LoadFailed morning={morning} />;
  return (
    <>
      {morning.status === "loading" ? (
        <LoadingLines />
      ) : (
        <>
          {morning.priorities.length === 0 && <EmptyMorning morning={morning} />}
          <ListSection>
            <Alerts morning={morning} onOpen={onOpen} />
            {morning.priorities.map((p, i) => (
              <PriorityRow key={p.key} morning={morning} onOpen={onOpen} index={i} swap />
            ))}
            <MissingRow morning={morning} source="priorities" />
            <MissedRow morning={morning} onOpen={onOpen} />
            <DatedRow morning={morning} onOpen={onOpen} />
          </ListSection>
        </>
      )}
      <SwapNote morning={morning} />
      {morning.status === "ready" && <RestInOne morning={morning} onOpen={onOpen} />}
    </>
  );
}

function FirstPriority({ morning, onOpen, slot }: VersionProps & { slot?: boolean }) {
  const [first] = morning.priorities;
  if (!first) return <EmptyMorning morning={morning} />;
  return (
    <section aria-label="First priority" className={cn("flex flex-col gap-3 rounded-lg border border-line bg-surface p-4", slot && "h-[158px]")}>
      <div className="flex flex-col gap-1">
        <h1 className={cn("text-heading font-medium text-ink", slot ? "line-clamp-2" : "line-clamp-3")}>{first.title}</h1>
        <p className={cn("text-body text-ink-2", slot ? "truncate" : "line-clamp-2")}>{secondLine(first)}</p>
      </div>
      <div className="mt-auto flex gap-2">
        <Button
          variant={morning.lines?.waiting.length ? "outline" : "default"}
          className={cn(TAP_CLASS, slot && "min-w-36")}
          onClick={() => onOpen({ kind: "place", title: first.title, place: PLACE[first.kind] })}
        >
          Open {PLACE[first.kind]}
        </Button>
        {morning.next && (
          <Button variant="outline" className={TAP_CLASS} aria-label={`Swap: ${first.title}`} onClick={() => morning.swap(0, true)}>
            Swap
          </Button>
        )}
      </div>
    </section>
  );
}

function VersionB({ morning, onOpen }: VersionProps) {
  if (morning.status === "error") return <LoadFailed morning={morning} />;
  return (
    <>
      {morning.status === "loading" ? (
        <LoadingLines first="h-44" />
      ) : (
        <>
          {hasAlerts(morning) && (
            <ListSection>
              <Alerts morning={morning} onOpen={onOpen} />
            </ListSection>
          )}
          <FirstPriority morning={morning} onOpen={onOpen} />
          <ListSection>
            {morning.priorities.slice(1).map((p, i) => (
              <PriorityRow key={p.key} morning={morning} onOpen={onOpen} index={i + 1} swap={false} />
            ))}
            <MissingRow morning={morning} source="priorities" />
            <MissedRow morning={morning} onOpen={onOpen} />
            <DatedRow morning={morning} onOpen={onOpen} />
          </ListSection>
        </>
      )}
      <SwapNote morning={morning} />
      {morning.status === "ready" && <RestInFolds morning={morning} onOpen={onOpen} />}
    </>
  );
}

function PhoneH({ morning, onOpen }: VersionProps) {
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
              <PriorityRow key={i} morning={morning} onOpen={onOpen} index={i} swap slot={i === 0 ? "first" : "small"} />
            ))}
            <MissingRow morning={morning} source="priorities" />
            <DatedRow morning={morning} onOpen={onOpen} />
            <MissedRow morning={morning} onOpen={onOpen} />
          </ListSection>
        </>
      )}
      <SwapNote morning={morning} />
      {morning.status === "ready" && <RestInOne morning={morning} onOpen={onOpen} />}
    </>
  );
}

function DesktopH({ morning, onOpen }: VersionProps) {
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
            <FirstPriority morning={morning} onOpen={onOpen} slot />
            <ListSection>
              {morning.priorities.slice(1).map((_, i) => (
                <PriorityRow key={i} morning={morning} onOpen={onOpen} index={i + 1} swap slot="small" />
              ))}
              <MissingRow morning={morning} source="priorities" />
              <DatedRow morning={morning} onOpen={onOpen} />
              <MissedRow morning={morning} onOpen={onOpen} />
            </ListSection>
          </>
        )}
        <SwapNote morning={morning} />
      </div>
      {morning.status === "ready" && <DesktopSide morning={morning} onOpen={onOpen} />}
    </div>
  );
}

function VersionH(props: VersionProps) {
  const isMobile = useIsMobile();
  if (props.morning.status === "error") return <LoadFailed morning={props.morning} />;
  return isMobile ? <PhoneH {...props} /> : <DesktopH {...props} />;
}

const VERSIONS = { a: VersionA, b: VersionB, h: VersionH };

export function MorningLines({ version, ...props }: VersionProps & { version: Version }) {
  const Lines = VERSIONS[version];
  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto">
      <div className={cn(COLUMN_CLASS, version === "h" && "desk:max-w-[1344px]")}>
        <Lines {...props} />
      </div>
    </div>
  );
}
