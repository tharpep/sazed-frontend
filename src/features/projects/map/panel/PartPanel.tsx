import { useState } from "react";

import { attachmentUrl } from "@/api/notes";
import type { MapCardStatus, MapPart, ProjectMap } from "@/api/projectMap";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { childrenOf, neighbours, under, waitsIn } from "../model";
import type { Target } from "../usePanelTrail";
import { sentence } from "../words";
import { CardRows, Fold, PartRows, Rows, Section, StepRows, WaitRows, newestFirst } from "./rows";

function Facts({ part }: { part: MapPart }) {
  const [large, setLarge] = useState(false);
  const [failed, setFailed] = useState(false);
  const picture = failed ? null : part.picture;
  const now = part.now ?? [];
  if (!picture && !now.length) return null;
  return (
    <div className={cn("grid gap-3.5", picture && now.length > 0 && !large && "grid-cols-[128px_minmax(0,1fr)]")}>
      {picture && (
        <figure className="min-w-0">
          <Button
            variant="ghost"
            aria-pressed={large}
            aria-label="Show the picture large"
            onClick={() => setLarge((v) => !v)}
            className="block h-auto w-full p-0"
          >
            <img
              src={attachmentUrl(picture.src, 1080)}
              alt={picture.caption || part.name}
              onError={() => setFailed(true)}
              className={cn(
                "block rounded-[10px] border border-line",
                large ? "h-auto w-full object-contain" : "h-59 w-32 object-cover object-top"
              )}
            />
          </Button>
          <figcaption className="mt-1 text-caption text-muted-foreground [overflow-wrap:anywhere]">
            {picture.caption ? `${sentence(picture.caption)} ` : ""}
            {large ? "Tap to shrink." : "Tap to enlarge."}
          </figcaption>
        </figure>
      )}
      {now.length > 0 && (
        <Section title="Works today">
          <Rows>
            {now.map((line) => (
              <li key={line} className="py-1.5 text-body leading-[19px] [overflow-wrap:anywhere]">
                {line}
              </li>
            ))}
          </Rows>
        </Section>
      )}
    </div>
  );
}

const quoteTitle = (from: string | null | undefined) =>
  from ? `From ${/^(A|An|The) /.test(from) ? from[0].toLowerCase() + from.slice(1) : from}` : "Quote";

export function PartPanel({ data, part, onGo }: { data: ProjectMap; part: MapPart; onGo: (target: Target) => void }) {
  const map = data.map!;
  const inside = under(map, part.id);
  const steps = data.road.steps.filter((s) => s.parts.some((p) => inside.includes(p)));
  const coming = new Set(steps.map((s) => s.id));
  const cards = data.cards.filter((c) => c.part && inside.includes(c.part));
  const yours = data.waits ? waitsIn(data, part.id) : [];
  const listed = new Set(yours.map((w) => w.card_id));
  const rest = cards.filter((c) => !listed.has(c.id));
  const loose = (status: MapCardStatus) => rest.filter((c) => c.status === status && !(c.step && coming.has(c.step)));
  const [needs, building, stalled] = (["needs_me", "in_flight", "stalled"] as const).map(loose);
  const waiting = rest.filter((c) => c.status === "next" && !c.step);
  const finished = newestFirst(cards.filter((c) => c.status === "done"));
  const kids = childrenOf(map, part.id);
  const linked = neighbours(map, part.id).flatMap((id) => map.parts.filter((p) => p.id === id));

  return (
    <>
      <p className="text-body text-ink-2 [overflow-wrap:anywhere]">{sentence(part.what)}</p>
      <Facts part={part} />
      {part.quote && (
        <Section title={quoteTitle(part.quote.from)}>
          <blockquote className="border-l-3 border-line py-0.5 pl-3 text-body leading-[21px] [overflow-wrap:anywhere]">
            {part.quote.text}
          </blockquote>
        </Section>
      )}
      {steps.length > 0 && (
        <Section title="Coming here">
          <StepRows data={data} steps={steps} onGo={onGo} />
        </Section>
      )}
      {kids.length > 0 && (
        <Section title="Inside it">
          <PartRows data={data} parts={kids} onGo={onGo} />
        </Section>
      )}
      {linked.length > 0 && (
        <Section title="Connected to">
          <PartRows data={data} parts={linked} onGo={onGo} />
        </Section>
      )}
      {yours.length > 0 && (
        <Section title={`Needs you · ${yours.length}`}>
          <WaitRows data={data} waits={yours} onGo={onGo} />
        </Section>
      )}
      {!data.waits && needs.length > 0 && (
        <Section title={`Needs you · ${needs.length}`}>
          <CardRows cards={needs} />
        </Section>
      )}
      {building.length > 0 && (
        <Section title={`Being built · ${building.length}`}>
          <CardRows cards={building} />
        </Section>
      )}
      {stalled.length > 0 && (
        <Section title={`Started, not moving · ${stalled.length}`}>
          <CardRows cards={stalled} />
        </Section>
      )}
      {waiting.length > 0 && (
        <Fold title={`Not planned yet · ${waiting.length}`}>
          <CardRows cards={waiting} />
        </Fold>
      )}
      {finished.length > 0 && (
        <Fold title={`Finished · ${finished.length}`}>
          <CardRows cards={finished} />
        </Fold>
      )}
    </>
  );
}
