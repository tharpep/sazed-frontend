import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

import type { MapCard, MapPart, ProjectMap, RoadStep } from "@/api/projectMap";
import type { Wait } from "@/api/projects";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { openCardSheet } from "@/features/backlog/CardSheet";
import { cn } from "@/lib/utils";

import { waitName, waitSince, waitWords } from "../../waits";
import { Dot } from "../Dot";
import { Glyph } from "../Glyph";
import { partState, under } from "../model";
import { isMarked } from "../moved";
import { canOpen, openWait } from "../openWait";
import type { Target } from "../usePanelTrail";
import { cardLook, day, stepLook, waitText } from "../words";

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-meta font-medium text-ink-2">{title}</h3>
      {children}
    </section>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col divide-y divide-line">{children}</ul>;
}

export function Fold({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex min-h-11 w-full items-center gap-2 text-left text-body font-medium text-ink">
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]:rotate-90"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{title}</span>
        {aside && <span className="shrink-0 text-caption font-normal text-muted-foreground">{aside}</span>}
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

const ROW_CLASS = "grid min-h-11 w-full grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-[9px] px-0 py-1.5 text-left font-normal text-ink";

export function Row({ mark, title, small, end, onClick }: { mark: ReactNode; title: string; small?: string; end?: ReactNode; onClick?: () => void }) {
  const text = (
    <>
      <span className="grid place-items-center">{mark}</span>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {title}
        {small && <span className="block text-caption text-muted-foreground">{small}</span>}
      </span>
    </>
  );
  return (
    <li>
      {onClick ? (
        <Button variant="ghost" onClick={onClick} className={cn(ROW_CLASS, "h-auto shrink whitespace-normal")}>
          {text}
          {end ?? <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />}
        </Button>
      ) : (
        <div className={cn(ROW_CLASS, "text-body")}>
          {text}
          {end}
        </div>
      )}
    </li>
  );
}

export function StepRows({ data, steps, onGo }: { data: ProjectMap; steps: RoadStep[]; onGo: (target: Target) => void }) {
  return (
    <Rows>
      {steps.map((s) => (
        <Row
          key={s.id}
          mark={<Glyph look={stepLook(s)} n={s.n} />}
          title={s.title}
          small={waitText(s, data.road.steps)}
          onClick={() => onGo({ kind: "step", id: s.id })}
        />
      ))}
    </Rows>
  );
}

export function PartRows({ data, parts, onGo }: { data: ProjectMap; parts: MapPart[]; onGo: (target: Target) => void }) {
  return (
    <Rows>
      {parts.map((p) => {
        const states = under(data.map!, p.id).map((id) => partState(data, id));
        const look = states.includes("needs_me") ? "needs_me" : states.includes("in_flight") ? "in_flight" : null;
        return (
          <Row
            key={p.id}
            mark={look && <Glyph look={look} size="sm" />}
            title={p.name}
            small={p.what}
            end={isMarked(data, { kind: "part", id: p.id }) ? <Dot said className="mr-0.5" /> : undefined}
            onClick={() => onGo({ kind: "part", id: p.id })}
          />
        );
      })}
    </Rows>
  );
}

export function CardRows({ cards }: { cards: MapCard[] }) {
  return (
    <Rows>
      {cards.map((c) => (
        <Row
          key={c.id}
          mark={<Glyph look={cardLook(c)} size="sm" />}
          title={c.title}
          end={c.status === "done" ? <time className="text-caption whitespace-nowrap text-muted-foreground">{day(c.done_at)}</time> : undefined}
          onClick={() => openCardSheet({ id: c.id, kind: "item", job_id: null })}
        />
      ))}
    </Rows>
  );
}

export function WaitRows({ data, waits, onGo }: { data: ProjectMap; waits: Wait[]; onGo: (target: Target) => void }) {
  return (
    <Rows>
      {waits.map((w) => {
        const since = waitSince(w);
        return (
          <Row
            key={w.card_id ?? `${w.kind}:${w.step}:${w.title}`}
            mark={w.kind !== "plan" && <Glyph look="needs_me" size="sm" />}
            title={waitName(w)}
            small={waitWords(w)}
            end={since ? <span className="text-caption whitespace-nowrap text-muted-foreground">{since}</span> : undefined}
            onClick={canOpen(w, data) ? () => openWait(w, onGo) : undefined}
          />
        );
      })}
    </Rows>
  );
}

export const newestFirst = (cards: MapCard[]) => [...cards].sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? ""));
