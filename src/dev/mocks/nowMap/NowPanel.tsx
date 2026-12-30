import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { Button } from "@/components/ui/button";
import { plural, secondsBetween, span } from "@/features/live/format";
import { Opened, Row } from "@/features/live/RunningNow";
import { usePanelTrail } from "@/features/projects/map/usePanelTrail";
import { useNavStore } from "@/store/navStore";

import { WaitRow, waitCount, type Clock, type Hands } from "./Frame";
import { NOWHERE, type NowUnit, type ProjectFrame, type Wait, type WaitKind } from "./place";

export type Target =
  | { kind: "project"; id: string }
  | { kind: "part"; id: string }
  | { kind: "unit"; id: string }
  | { kind: "waits"; id: WaitKind };

export interface Trail {
  trail: Target[];
  opener: { current: HTMLElement | null };
  open: (target: Target) => void;
  push: (target: Target) => void;
  back: () => void;
  close: () => void;
}

export const useTrail = () => usePanelTrail() as unknown as Trail;

export const KIND_TITLE: Record<WaitKind, string> = {
  answer: "Stopped until you answer",
  merge: "Ready to merge",
  plan: "Plans to approve",
  other: "Also waiting",
};

const BESIDE_QUERY = "(min-width: 2400px)";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-meta font-medium text-ink-2">{title}</h3>
      {children}
    </section>
  );
}

function WaitList({ waits, hands, clock }: { waits: Wait[]; hands: Hands; clock: Clock }) {
  return (
    <div className="-mx-2 flex flex-col gap-0.5">
      {waits.map((wait) => (
        <WaitRow
          key={wait.key}
          wait={wait}
          selected={hands.selected === wait.key}
          aside={wait.need.since && <span className="font-normal text-muted-foreground">{` · for ${span(secondsBetween(wait.need.since, clock.nowMs))}`}</span>}
          onOpen={() => hands.onWait(wait)}
        />
      ))}
    </div>
  );
}

function UnitList({ units, hands, clock }: { units: NowUnit[]; hands: Hands; clock: Clock }) {
  return (
    <div className="flex flex-col divide-y divide-line overflow-hidden rounded-[10px] border border-line bg-surface">
      {units.map((unit) => (
        <Row
          key={`${unit.kind}:${unit.id}`}
          unit={unit}
          asOfMs={clock.asOfMs}
          nowMs={clock.nowMs}
          lost={clock.isLost(unit)}
          open={false}
          onToggle={() => hands.onUnit(unit)}
          kept={clock.kept}
        />
      ))}
    </div>
  );
}

const total = (n: number) => `${plural(n, "thing waits", "things wait")} for you`;

interface Shown {
  title: string;
  description?: string;
  body: ReactNode;
  footer?: ReactNode;
}

function ProjectBody({ frame, hands, clock }: { frame: ProjectFrame; hands: Hands; clock: Clock }) {
  return (
    <>
      {frame.units.length > 0 && (
        <Section title="Running">
          <UnitList units={frame.units} hands={hands} clock={clock} />
        </Section>
      )}
      {frame.boxes.map((box) => (
        <Section key={box.id} title={box.name}>
          <WaitList waits={box.waits} hands={hands} clock={clock} />
        </Section>
      ))}
      {frame.loose.length > 0 && (
        <Section title={frame.slug === NOWHERE ? "Waiting" : "On no part yet"}>
          <WaitList waits={frame.loose} hands={hands} clock={clock} />
        </Section>
      )}
    </>
  );
}

function content(target: Target, frames: ProjectFrame[], units: NowUnit[], hands: Hands, clock: Clock): Shown | null {
  switch (target.kind) {
    case "project": {
      const frame = frames.find((f) => f.slug === target.id);
      if (!frame) return null;
      const open = () => useNavStore.getState().openItem({ kind: "project", id: frame.slug });
      return {
        title: frame.title,
        description: waitCount(frame, clock) ? total(waitCount(frame, clock)) : "Nothing waits for you",
        body: <ProjectBody frame={frame} hands={hands} clock={clock} />,
        footer: frame.slug !== NOWHERE && (
          <Button variant="outline" onClick={open} className="h-11 flex-1 desk:h-8 desk:flex-none">
            Open the whole project
          </Button>
        ),
      };
    }
    case "part": {
      const [slug, id] = target.id.split("/");
      const frame = frames.find((f) => f.slug === slug);
      const box = frame?.boxes.find((b) => b.id === id);
      return (
        (box && {
          title: box.name,
          description: `${frame!.title} · ${total(box.waits.length)}`,
          body: <WaitList waits={box.waits} hands={hands} clock={clock} />,
        }) ??
        null
      );
    }
    case "unit": {
      const unit = units.find((u) => u.id === target.id);
      const lost = !!unit && clock.isLost(unit);
      return (
        (unit && {
          title: unit.title,
          description: [unit.place?.title ?? "Not on a project", unit.computer && `on the ${unit.computer}`].filter(Boolean).join(" · "),
          body: <Opened unit={unit} nowMs={clock.nowMs} lost={lost} kept={clock.kept} flat />,
        }) ??
        null
      );
    }
    case "waits": {
      const found = frames.map((f) => ({ frame: f, waits: f.waits.filter((w) => w.kind === target.id) })).filter((f) => f.waits.length);
      const asking = target.id === "answer" ? units.filter((u) => u.state === "needs_you" && !clock.isLost(u)) : [];
      const count = found.reduce((sum, f) => sum + f.waits.length, asking.length);
      if (!count) return null;
      return {
        title: KIND_TITLE[target.id],
        description: `${total(count)}, by project`,
        body: (
          <>
            {asking.length > 0 && <UnitList units={asking} hands={hands} clock={clock} />}
            {found.map(({ frame, waits }) => (
              <Section key={frame.slug} title={frame.title}>
                <WaitList waits={waits} hands={hands} clock={clock} />
              </Section>
            ))}
          </>
        ),
      };
    }
  }
}

function HoldFocus() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const panel = ref.current?.closest<HTMLElement>('[data-slot="detail-panel"]');
    if (panel && !panel.contains(document.activeElement)) panel.focus();
  }, []);
  return <span ref={ref} hidden />;
}

interface NowPanelProps {
  nav: Trail;
  frames: ProjectFrame[];
  units: NowUnit[];
  hands: Hands;
  clock: Clock;
}

export function NowPanel({ nav, frames, units, hands, clock }: NowPanelProps) {
  const { trail, opener, back, close } = nav;
  const target = trail[trail.length - 1];
  const [held, setHeld] = useState(target);
  if (target && target !== held) setHeld(target);
  const shown = held ? content(held, frames, units, hands, clock) : null;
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
