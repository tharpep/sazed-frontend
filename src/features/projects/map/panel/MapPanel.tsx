import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ChevronLeft } from "lucide-react";

import type { ProjectMap } from "@/api/projectMap";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Button } from "@/components/ui/button";

import type { MapExtras } from "../extras";
import { sinceWords } from "../moved";
import type { Target } from "../usePanelTrail";
import { EarlierPanel, LoosePanel, PastPanel } from "./CardPanels";
import { MovedHere, MovedPanel } from "./MovedPanels";
import { PartPanel } from "./PartPanel";
import { StepPanel } from "./StepPanel";
import { WaitsPanel } from "./WaitsPanel";

const BESIDE_QUERY = "(min-width: 1400px)";

function content(data: ProjectMap, target: Target, onGo: (target: Target) => void): { title: string; body: ReactNode } | null {
  switch (target.kind) {
    case "part": {
      const part = data.map?.parts.find((p) => p.id === target.id);
      return part ? { title: part.name, body: <PartPanel data={data} part={part} onGo={onGo} /> } : null;
    }
    case "step": {
      const step = data.road.steps.find((s) => s.id === target.id);
      return step ? { title: step.title, body: <StepPanel data={data} step={step} onGo={onGo} /> } : null;
    }
    case "past": {
      const entry = data.past.find((e) => e.id === target.id);
      return entry ? { title: entry.title, body: <PastPanel data={data} entry={entry} /> } : null;
    }
    case "earlier":
      return { title: "How it got here", body: <EarlierPanel data={data} /> };
    case "loose":
      return { title: "Not planned yet", body: <LoosePanel data={data} /> };
    case "waits":
      return data.waits ? { title: "Waits for you", body: <WaitsPanel data={data} onGo={onGo} /> } : null;
    case "moved":
      return data.moved ? { title: `Since ${sinceWords(data.moved)}`, body: <MovedPanel data={data} onGo={onGo} /> } : null;
    case "comments":
      return null;
  }
}

export function HoldFocus() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const panel = ref.current?.closest<HTMLElement>('[data-slot="detail-panel"]');
    if (panel && !panel.contains(document.activeElement)) panel.focus();
  }, []);
  return <span ref={ref} hidden />;
}

interface MapPanelProps {
  data: ProjectMap | null;
  trail: Target[];
  opener: RefObject<HTMLElement | null>;
  onGo: (target: Target) => void;
  onBack: () => void;
  onClose: () => void;
  extras?: MapExtras["panel"];
  commentsPending?: boolean;
}

export function MapPanel({ data, trail, opener, onGo, onBack, onClose, extras, commentsPending }: MapPanelProps) {
  const target = trail[trail.length - 1];
  const [held, setHeld] = useState(target);
  if (target && target !== held) setHeld(target);
  const own = data && held ? content(data, held, onGo) : null;
  const extra = data && held ? extras?.(data, held, onGo) : undefined;
  const shown = own ?? (extra?.title ? { title: extra.title, body: null } : null);
  const key = held && `${held.kind}:${"id" in held ? held.id : ""}`;
  const unheard = (target?.kind === "moved" && data?.moved === undefined) || (target?.kind === "comments" && commentsPending);
  const gone = !!data && !!target && !shown && !unheard;

  useEffect(() => {
    if (gone) onBack();
  }, [gone, key, onBack]);

  return (
    <DetailPanel
      open={!!target && !!shown}
      title={shown?.title ?? ""}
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
      footer={extra?.footer}
      aboveKeyboard={!!extra?.footer}
    >
      <HoldFocus key={key} />
      {data?.moved && held && <MovedHere key={`moved ${key}`} data={data} target={held} />}
      {extra?.first}
      {shown?.body}
    </DetailPanel>
  );
}
