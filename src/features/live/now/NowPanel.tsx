import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

import type { LiveOpenUnit, LiveProject } from "@/api/live";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Button } from "@/components/ui/button";
import { Square } from "@/features/projects/map/Box";
import { Glyph } from "@/features/projects/map/Glyph";
import { usePanelTrail } from "@/features/projects/map/usePanelTrail";
import { waitSince } from "@/features/projects/waits";
import { cn } from "@/lib/utils";
import { useNavStore } from "@/store/navStore";

import { plural } from "../format";
import { Opened, Row } from "../RunningNow";
import { waitCount, type Clock, type Hands } from "./Frame";
import { MergeList } from "./MergeList";
import { isPlan, NOWHERE, stops, titleOf, type Pill, type ProjectFrame, type Wait } from "./model";

export type Target =
  | { kind: "project"; id: string }
  | { kind: "part"; id: string }
  | { kind: "unit"; id: string }
  | { kind: "waits"; id: string };

export const useTrail = () => usePanelTrail<Target>();

const LIST_TITLE: Record<string, string> = {
  stopped: "Stopped until you answer",
  merge: "Ready to merge",
  hand: "By hand",
  answer: "To answer",
  say: "To say",
  plan: "Plans to read",
  confirm: "To confirm",
  more: "Also waiting",
};

const BESIDE_QUERY = "(min-width: 2400px)";

const total = (n: number) => `${plural(n, "thing waits", "things wait")} for you`;

function countWords(waits: Wait[], units: LiveOpenUnit[], clock: Clock): string {
  const waiting = waitCount(waits, units, clock);
  const plans = waits.filter(isPlan).length;
  const words = [waiting > 0 && total(waiting), plans > 0 && `${plural(plans, "plan", "plans")} to read`];
  return words.filter(Boolean).join(" · ") || "Nothing waits for you";
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-meta font-medium text-ink-2">{title}</h3>
      {children}
    </section>
  );
}

function WaitRow({ wait, selected, onOpen }: { wait: Wait; selected: boolean; onOpen: () => void }) {
  const stopped = stops(wait);
  return (
    <Button
      variant="ghost"
      onClick={onOpen}
      aria-current={selected || undefined}
      className={cn(
        "grid h-auto min-h-11 w-full shrink grid-cols-[16px_minmax(0,1fr)] items-start gap-x-2 rounded-lg px-2 py-1.5 text-left font-normal whitespace-normal text-ink desk:min-h-0 desk:py-1",
        stopped && "bg-warn/10 hover:bg-warn/15",
        selected && "outline-2 -outline-offset-2 outline-ink outline-solid"
      )}
    >
      <span className="grid h-[18px] place-items-center">
        {stopped ? <Glyph look="needs_me" className="size-4" /> : <Square status={isPlan(wait) ? "next" : "needs_me"} />}
      </span>
      <span className="min-w-0">
        <span className="block text-meta [overflow-wrap:anywhere]">{wait.name}</span>
        <span className="block text-caption [overflow-wrap:anywhere]">
          <span className={stopped ? "font-medium text-warn" : "text-ink-2"}>{wait.todo}</span>
          {wait.need.since && <span className="text-muted-foreground">{`${wait.todo ? " · " : ""}${waitSince(wait.need)}`}</span>}
        </span>
      </span>
    </Button>
  );
}

function WaitList({ waits, hands }: { waits: Wait[]; hands: Hands }) {
  return (
    <div className="-mx-2 flex flex-col gap-0.5">
      {waits.map((wait) => (
        <WaitRow key={wait.key} wait={wait} selected={hands.selected === wait.key} onOpen={() => hands.onWait(wait)} />
      ))}
    </div>
  );
}

function UnitList({ units, hands, clock }: { units: LiveOpenUnit[]; hands: Hands; clock: Clock }) {
  return (
    <div className="flex shrink-0 flex-col divide-y divide-line overflow-hidden rounded-[10px] border border-line bg-surface">
      {units.map((unit) => (
        <Row
          key={`${unit.kind}:${unit.id}`}
          unit={unit}
          asOfMs={clock.asOfMs}
          nowMs={clock.nowMs}
          lost={clock.isLost(unit)}
          onToggle={() => hands.onUnit(unit)}
          kept={clock.kept}
        />
      ))}
    </div>
  );
}

interface Shown {
  title: string;
  description?: string;
  body: ReactNode;
  footer?: ReactNode;
}

interface Feed {
  frames: ProjectFrame[];
  units: LiveOpenUnit[];
  projects: LiveProject[];
  pills: Pill[];
  hands: Hands;
  clock: Clock;
  whole: boolean;
}

function projectShown(slug: string, { frames, hands, clock }: Feed): Shown | null {
  const frame = frames.find((f) => f.slug === slug);
  if (!frame) return null;
  const open = () => useNavStore.getState().openItem({ kind: "project", id: frame.slug });
  return {
    title: frame.title,
    description: countWords(frame.waits, frame.units, clock),
    body: (
      <>
        {frame.units.length > 0 && (
          <Section title="Running">
            <UnitList units={frame.units} hands={hands} clock={clock} />
          </Section>
        )}
        {frame.boxes.map((box) => (
          <Section key={box.id} title={box.name}>
            <WaitList waits={box.waits} hands={hands} />
          </Section>
        ))}
      </>
    ),
    footer: frame.slug !== NOWHERE && (
      <Button variant="outline" onClick={open} className="h-11 flex-1 desk:h-8 desk:flex-none">
        Open the whole project
      </Button>
    ),
  };
}

function partShown(target: string, { frames, hands, clock }: Feed): Shown | null {
  const [slug, id] = target.split("/");
  const frame = frames.find((f) => f.slug === slug);
  const box = frame?.boxes.find((b) => b.id === id);
  if (!frame || !box) return null;
  return {
    title: box.name,
    description: `${frame.title} · ${countWords(box.waits, [], clock)}`,
    body: <WaitList waits={box.waits} hands={hands} />,
  };
}

function unitShown(id: string, { units, projects, clock }: Feed): Shown | null {
  const unit = units.find((u) => u.id === id);
  if (!unit) return null;
  const project = titleOf(projects, unit.project ?? NOWHERE);
  return {
    title: unit.title,
    description: [project, unit.computer && `on the ${unit.computer}`].filter(Boolean).join(" · "),
    body: <Opened key={unit.id} unit={unit} nowMs={clock.nowMs} lost={clock.isLost(unit)} kept={clock.kept} flat />,
  };
}

function mergeShown({ pills, projects, hands, whole }: Feed): Shown | null {
  const waits = pills.find((p) => p.id === "merge")?.waits ?? [];
  const sorted = waits.some((w) => w.need.look);
  if (!sorted && (waits.length || !whole)) return null;
  return {
    title: LIST_TITLE.merge,
    description: `${waits.length || "Nothing"} ${waits.length > 1 ? "wait" : "waits"} for you`,
    body: <MergeList waits={waits} projects={projects} selected={hands.selected} onOpen={hands.onWait} />,
  };
}

function listShown(list: string, feed: Feed): Shown | null {
  const merge = list === "merge" ? mergeShown(feed) : null;
  if (merge) return merge;
  const { frames, units, pills, hands, clock } = feed;
  const listed = (w: Wait) => (list === "stopped" ? stops(w) : !!pills.find((p) => p.id === list)?.waits.includes(w));
  const found = frames.map((frame) => ({ frame, waits: frame.waits.filter(listed) })).filter((f) => f.waits.length);
  const asking = list === "stopped" ? units.filter((u) => u.state === "needs_you" && !clock.isLost(u)) : [];
  const count = found.reduce((sum, f) => sum + f.waits.length, asking.length);
  if (!count) return null;
  return {
    title: LIST_TITLE[list],
    description: `${list === "plan" ? plural(count, "plan", "plans") : total(count)}, by project`,
    body: (
      <>
        {asking.length > 0 && <UnitList units={asking} hands={hands} clock={clock} />}
        {found.map(({ frame, waits }) => (
          <Section key={frame.slug} title={frame.title}>
            <WaitList waits={waits} hands={hands} />
          </Section>
        ))}
      </>
    ),
  };
}

const SHOWN = { project: projectShown, part: partShown, unit: unitShown, waits: listShown };

function HoldFocus() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const panel = ref.current?.closest<HTMLElement>('[data-slot="detail-panel"]');
    if (panel && !panel.contains(document.activeElement)) panel.focus();
  }, []);
  return <span ref={ref} hidden />;
}

export function NowPanel({ nav, ...feed }: Feed & { nav: ReturnType<typeof useTrail> }) {
  const { trail, opener, back, close } = nav;
  const target = trail[trail.length - 1];
  const [held, setHeld] = useState(target);
  if (target && target !== held) setHeld(target);
  const shown = held ? (SHOWN[held.kind]?.(held.id, feed) ?? null) : null;
  const key = held && `${held.kind}:${held.id}`;
  const gone = !!target && !shown;

  useEffect(() => {
    if (gone) back();
  }, [gone, key, back]);

  return (
    <DetailPanel
      open={!!target && !!shown}
      title={shown?.title ?? ""}
      description={shown?.description}
      footer={shown?.footer || undefined}
      lead={
        trail.length > 1 && (
          <Button variant="ghost" aria-label="Back" onClick={back} className="h-11 shrink-0 gap-0.5 px-1.5 font-normal desk:h-8">
            <ChevronLeft aria-hidden="true" />
            Back
          </Button>
        )
      }
      beside={BESIDE_QUERY}
      itemKey={key}
      finalFocus={() => (opener.current?.isConnected ? opener.current : null)}
      onClose={close}
    >
      <HoldFocus key={key} />
      {shown?.body}
    </DetailPanel>
  );
}
