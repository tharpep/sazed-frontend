import type { MapCard, ProjectMap, RoadStep } from "@/api/projectMap";

import { Glyph } from "../Glyph";
import type { Target } from "../usePanelTrail";
import { LOOK_WORD, progress, stepLook, waitsFor } from "../words";
import { CardRows, PartRows, Section, StepRows } from "./rows";

function nothingBefore(step: RoadStep, cards: MapCard[]): string {
  if (step.needs) return `You: ${step.needs}`;
  if (step.status === "in_flight") return "Nothing. It is being built.";
  if (step.status === "needs_me") return "You.";
  if (step.status === "blocked") return "It is marked blocked.";
  const started = step.done > 0 || cards.some((c) => c.status !== "next");
  return started ? "Nothing. It has started." : "Nothing. It can start.";
}

export function StepPanel({ data, step, onGo }: { data: ProjectMap; step: RoadStep; onGo: (target: Target) => void }) {
  const { steps } = data.road;
  const before = waitsFor(step, steps);
  const after = steps.filter((s) => s.waits_for.includes(step.id));
  const parts = step.parts.flatMap((id) => data.map?.parts.filter((p) => p.id === id) ?? []);
  const cards = step.cards.flatMap((id) => data.cards.filter((c) => c.id === id));
  const look = stepLook(step);
  const counted = progress(step);

  return (
    <>
      <p className="flex items-center gap-2 text-body text-ink-2">
        <Glyph look={look} n={step.n} />
        {LOOK_WORD[look]} · number {step.n} of {steps.length}
        {counted && ` · ${counted}`}
      </p>
      {step.sub && <p className="text-body [overflow-wrap:anywhere]">{step.sub}</p>}
      {step.note && <p className="text-body whitespace-pre-line text-ink-2 [overflow-wrap:anywhere]">{step.note}</p>}
      <Section title="Waits for">
        {before.length ? (
          <>
            <StepRows data={data} steps={before} onGo={onGo} />
            {step.needs && <p className="text-body [overflow-wrap:anywhere]">Then you: {step.needs}</p>}
          </>
        ) : (
          <p className="text-body [overflow-wrap:anywhere]">{nothingBefore(step, cards)}</p>
        )}
      </Section>
      {after.length > 0 && (
        <Section title="Then">
          <StepRows data={data} steps={after} onGo={onGo} />
        </Section>
      )}
      {parts.length > 0 && (
        <Section title="Where it lands">
          <PartRows data={data} parts={parts} onGo={onGo} />
        </Section>
      )}
      {cards.length > 0 && (
        <Section title={cards.length > 1 ? "Cards on the board" : "Card on the board"}>
          <CardRows cards={cards} />
        </Section>
      )}
    </>
  );
}
