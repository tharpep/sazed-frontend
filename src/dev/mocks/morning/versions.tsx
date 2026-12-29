import { useIsMobile } from "@/hooks/useIsMobile";
import { ListSection } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { PLACE, type OpenPanel } from "./panel";
import { RestInFolds, RestInOne } from "./rest";
import {
  DatedRow,
  DownRow,
  EmptyMorning,
  LoadFailed,
  LoadingLines,
  MissedRow,
  PriorityRow,
  SwapNote,
  TAP_CLASS,
  UnknownRow,
  WaitingRow,
} from "./rows";
import type { Morning } from "./useMorning";

export type Version = "a" | "b" | "h";

interface VersionProps {
  morning: Morning;
  onOpen: OpenPanel;
}

const COLUMN_CLASS = "flex w-full max-w-[680px] flex-col gap-3 px-4 pt-4 pb-6 desk:px-8 desk:pt-6";

const hasAlerts = ({ lines }: Morning) =>
  lines !== null && (lines.down.length > 0 || lines.waiting.length > 0 || lines.unknown !== null);

function Alerts({ morning, onOpen }: VersionProps) {
  return (
    <>
      <DownRow morning={morning} onOpen={onOpen} />
      <UnknownRow morning={morning} />
      <WaitingRow morning={morning} onOpen={onOpen} />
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
          {morning.priorities.length === 0 && <EmptyMorning />}
          <ListSection>
            <Alerts morning={morning} onOpen={onOpen} />
            {morning.priorities.map((p, i) => (
              <PriorityRow key={p.key} morning={morning} onOpen={onOpen} index={i} swap />
            ))}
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

function FirstPriority({ morning, onOpen }: VersionProps) {
  const [first] = morning.priorities;
  if (!first) return <EmptyMorning />;
  return (
    <section aria-label="First priority" className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
      <div className="flex flex-col gap-1">
        <p className="text-meta text-muted-foreground">{first.why}</p>
        <h1 className="line-clamp-3 text-heading font-medium text-ink">{first.title}</h1>
        {first.nextStep && <p className="line-clamp-2 text-body text-ink-2">{first.nextStep}</p>}
      </div>
      <div className="flex gap-2">
        <Button
          variant={morning.lines?.waiting.length ? "outline" : "default"}
          className={TAP_CLASS}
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

function VersionH({ morning, onOpen }: VersionProps) {
  const isMobile = useIsMobile();
  if (morning.status === "error") return <LoadFailed morning={morning} />;
  return (
    <div className="grid gap-x-8 gap-y-3 @[760px]:grid-cols-[minmax(0,1fr)_260px]">
      <div className="flex min-w-0 flex-col gap-3">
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
                <PriorityRow key={p.key} morning={morning} onOpen={onOpen} index={i + 1} swap />
              ))}
              <DatedRow morning={morning} onOpen={onOpen} />
              <MissedRow morning={morning} onOpen={onOpen} />
            </ListSection>
          </>
        )}
        <SwapNote morning={morning} />
      </div>
      {morning.status === "ready" &&
        (isMobile ? <RestInOne morning={morning} onOpen={onOpen} /> : <RestInFolds morning={morning} onOpen={onOpen} />)}
    </div>
  );
}

const VERSIONS = { a: VersionA, b: VersionB, h: VersionH };

export function MorningLines({ version, ...props }: VersionProps & { version: Version }) {
  const Lines = VERSIONS[version];
  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto">
      <div className={cn(COLUMN_CLASS, version === "h" && "desk:max-w-5xl")}>
        <Lines {...props} />
      </div>
    </div>
  );
}
