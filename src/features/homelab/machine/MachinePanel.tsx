import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { ChevronLeft } from "lucide-react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { Facts } from "@/components/system";
import { Button } from "@/components/ui/button";
import { HoldFocus } from "@/features/projects/map/panel/MapPanel";
import { Row, Rows, Section } from "@/features/projects/map/panel/rows";
import { refOf } from "@/features/projects/map/usePanelTrail";
import { count } from "@/features/projects/map/words";
import { cn } from "@/lib/utils";

import { gib } from "../format";
import { Actions } from "./Actions";
import { FactBar, FillBar } from "./Bar";
import { Square, TONE_CLASS } from "./MachineBox";
import {
  boxOf,
  clock,
  hitWords,
  itemOf,
  nearlyFull,
  percent,
  settledMoments,
  sideOf,
  stateWords,
  type Box,
  type Machine,
  type Moment,
  type Power,
  type State,
  type Target,
} from "./model";
import { useMoments } from "./useMoments";
import { Words } from "./Words";

const BESIDE_QUERY = "(min-width: 1280px)";
const MOMENTS_SHOWN = 4;
const RANK: Record<State, number> = { down: 0, restarting: 1, maintenance: 2, unknown: 3, up: 4 };

function titleOf(m: Machine, target: Target): string | null {
  if (target.kind === "machine") return m.host.name;
  return itemOf(m, target)?.name ?? sideOf(m, target)?.name ?? (target.kind === "box" ? (boxOf(m, target)?.name ?? null) : null);
}

function Happened({ told, now }: { told: { moments: Moment[]; missing: boolean } | null; now: number }) {
  const [all, setAll] = useState(false);
  const moments = told?.moments ?? [];
  const shown = all ? moments : moments.slice(0, MOMENTS_SHOWN);
  return (
    <Section title="What happened">
      {!told && <p className="text-meta text-muted-foreground">Loading…</p>}
      {told?.missing && <p className="text-meta text-ink-2">Some of the history can't be read right now.</p>}
      {told && !told.missing && !moments.length && <p className="text-meta text-ink-2">No downtime or restarts on record.</p>}
      {shown.length > 0 && (
        <Rows>
          {shown.map((m) => (
            <li key={m.key} className="flex items-baseline justify-between gap-3 py-2 text-meta">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {m.text}
                {m.small && <span className="text-muted-foreground"> · {m.small}</span>}
              </span>
              <time className="shrink-0 text-muted-foreground tabular-nums">{clock(m.at, now)}</time>
            </li>
          ))}
        </Rows>
      )}
      {moments.length > shown.length && (
        <Button variant="ghost" onClick={() => setAll(true)} className="h-11 self-start px-2 font-normal desk:-ml-2 desk:h-8">
          Show more
        </Button>
      )}
    </Section>
  );
}

function BoxFacts({ machine, box, item }: { machine: Machine; box: Box; item: boolean }) {
  const { memory, disk, cpu } = box.stats;
  const library = !item && machine.library?.vmid === box.vmid ? machine.library : null;
  const shelf = library
    ? [
        library.series && ["Series", `${count(library.series.count, "show")}, ${Math.round(Number(gib(library.series.bytes)))} GB`],
        library.movies && ["Movies", `${count(library.movies.count, "movie")}, ${Math.round(Number(gib(library.movies.bytes)))} GB`],
        library.downloads && ["Downloads", `${count(library.downloads.torrents, "download")}, ${Math.round(Number(gib(library.downloads.bytes)))} GB`],
        library.downloads?.not_imported.count && ["Not filed", `${count(library.downloads.not_imported.count, "finished download")}`],
        library.free_bytes != null && ["Room left", `${Math.round(Number(gib(library.free_bytes)))} GB`],
      ].filter((row): row is [string, string] => Array.isArray(row))
    : [];
  return (
    <>
      <Section title={box.services.length > 1 && item ? `All of ${box.name} uses` : "It uses"}>
        {memory || disk ? (
          <dl className="flex flex-col gap-3 pt-1">
            {memory && <FillBar label="Memory" fill={memory} />}
            {disk && <FillBar label="Disk" fill={disk} disk />}
            {cpu !== null && <FactBar label="Processor" words={`${Math.round(cpu)}%`} part={cpu} />}
          </dl>
        ) : (
          <p className="text-meta text-ink-2">{box.stopped ? "Nothing while it is stopped." : "Memory and disk can't be read right now."}</p>
        )}
      </Section>
      {shelf.length > 0 && (
        <Section title="Library">
          <Facts rows={shelf} />
        </Section>
      )}
    </>
  );
}

function HostFacts({ machine }: { machine: Machine }) {
  const { memory, cpu, pools } = machine.host;
  if (!memory && !pools.length) return <p className="text-meta text-ink-2">Memory and disk can't be read right now.</p>;
  return (
    <>
      {memory && (
        <Section title="It uses">
          <dl className="flex flex-col gap-3 pt-1">
            <FillBar label="Memory" fill={memory} />
            {cpu !== null && <FactBar label="Processor" words={`${Math.round(cpu)}%`} part={cpu} />}
          </dl>
        </Section>
      )}
      {pools.length > 0 && (
        <Section title="Its disks">
          <dl className="flex flex-col gap-3 pt-1">
            {pools.map((p) => (
              <FactBar
                key={p.name}
                label={p.name}
                words={`${Math.round(p.free / 1024 ** 3)} GB free of ${Math.round(p.total / 1024 ** 3)}`}
                part={percent(p)}
                warn={nearlyFull(p)}
              />
            ))}
          </dl>
        </Section>
      )}
    </>
  );
}

interface PanelProps {
  machine: Machine | null;
  now: number;
  reads: number;
  trail: Target[];
  problems: Record<number, string>;
  opener: RefObject<HTMLElement | null>;
  onGo: (target: Target) => void;
  onBack: () => void;
  onClose: () => void;
  onPress: (box: Box, power: Power) => void;
  onSaved: () => void;
}

function PartBody({ machine, target, now, reads, problems, onGo, onPress, onSaved }: Omit<PanelProps, "machine" | "trail" | "opener" | "onBack" | "onClose"> & { machine: Machine; target: Target }) {
  const box = boxOf(machine, target);
  const item = itemOf(machine, target);
  const side = sideOf(machine, target);
  const onHost = target.kind === "machine";
  const ids = item ? [item.id] : box ? box.services.map((s) => s.id) : onHost && machine.host.item ? [machine.host.item.id] : [];
  const several = !!box && box.services.length > 1;
  const told = useMoments(ids, box?.vmid ?? null, several ? box.name : "", reads);
  const state = stateWords(machine, target, now);
  return (
    <>
      <div className="flex flex-col gap-1.5">
        {side?.at !== "you" && (
          <p aria-live="polite" className={cn("text-body font-medium", TONE_CLASS[state.tone])}>
            {state.text}
          </p>
        )}
        <p className="text-body text-ink-2 [overflow-wrap:anywhere] phone:leading-7">
          <Words bits={hitWords(machine, target)} onGo={onGo} />
        </p>
      </div>
      {box && <Actions machine={machine} box={box} item={item} problem={box.vmid === null ? undefined : problems[box.vmid]} onPress={onPress} onSaved={onSaved} />}
      {!item && several && (
        <Section title="Inside it">
          <Rows>
            {[...box.services]
              .sort((a, b) => RANK[a.state] - RANK[b.state])
              .map((s) => {
                const said = s.state === "up" ? null : stateWords(machine, { kind: "service", id: s.id }, now).text;
                return <Row key={s.id} mark={<Square state={s.state} />} title={s.name} small={said ?? undefined} onClick={() => onGo({ kind: "service", id: s.id })} />;
              })}
          </Rows>
        </Section>
      )}
      {box && <BoxFacts machine={machine} box={box} item={!!item} />}
      {onHost && <HostFacts machine={machine} />}
      {!side && (
        <div className="min-h-[216px] shrink-0">
          <Happened told={told && { ...told, moments: settledMoments(told.moments, box?.move ?? null) }} now={now} />
        </div>
      )}
    </>
  );
}

export function MachinePanel({ machine, trail, opener, onBack, onClose, ...rest }: PanelProps) {
  const target = trail[trail.length - 1];
  const [held, setHeld] = useState(target);
  if (target && target !== held) setHeld(target);
  const title = machine && held ? titleOf(machine, held) : null;
  const key = held && refOf(held);
  const gone = !!machine && !!target && title === null;

  useEffect(() => {
    if (gone) onBack();
  }, [gone, key, onBack]);

  let body: ReactNode = null;
  if (machine && held && title !== null) body = <PartBody machine={machine} target={held} {...rest} />;
  return (
    <DetailPanel
      open={!!target && title !== null}
      title={title ?? ""}
      lead={
        trail.length > 1 && (
          <Button variant="ghost" aria-label="Back" onClick={onBack} className="h-11 shrink-0 gap-0.5 px-1.5 font-normal desk:h-8">
            <ChevronLeft aria-hidden="true" />
            Back
          </Button>
        )
      }
      beside={BESIDE_QUERY}
      itemKey={key}
      finalFocus={() => (opener.current?.isConnected ? opener.current : null)}
      onClose={onClose}
    >
      <HoldFocus key={key} />
      {body}
    </DetailPanel>
  );
}
