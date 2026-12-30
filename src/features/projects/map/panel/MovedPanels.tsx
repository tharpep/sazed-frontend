import type { MapCard, ProjectMap } from "@/api/projectMap";
import { Button } from "@/components/ui/button";
import { openCardSheet } from "@/features/backlog/CardSheet";
import { dayOf } from "@/features/home/morning";
import { clockOf } from "@/features/home/shipped";

import { Dot } from "../Dot";
import { Glyph } from "../Glyph";
import { isMarked, movedAt, movedOnMap, movedOnRoad, movedWords, sinceWords, type Place } from "../moved";
import type { Target } from "../usePanelTrail";
import { cardLook, count } from "../words";
import { Fold, Row, Rows, Section } from "./rows";

const SHOWN = 3;

function whatHappened(card: MapCard): string {
  if (card.status === "needs_me") return "Now waits for you";
  if (card.status === "in_flight") return "Started";
  const day = card.done_at ? dayOf(new Date(card.done_at), new Date()) : "";
  return card.done_at ? `Finished ${day} ${clockOf(card.done_at)}` : "Finished";
}

function Choice({ name, text }: { name: string; text: string }) {
  return (
    <span className="block text-body leading-[19px] [overflow-wrap:anywhere]">
      <span className="block text-caption text-muted-foreground">{name}</span>
      {text}
    </span>
  );
}

function MovedCards({ cards }: { cards: MapCard[] }) {
  return (
    <Rows>
      {cards.map((c) => (
        <li key={c.id}>
          <Button
            variant="ghost"
            onClick={() => openCardSheet({ id: c.id, kind: "item", job_id: null })}
            className="grid h-auto min-h-11 w-full shrink grid-cols-[14px_minmax(0,1fr)] items-start gap-x-[9px] px-0 py-2.5 text-left font-normal whitespace-normal text-ink"
          >
            <Glyph look={cardLook(c)} size="sm" className="mt-[3px]" />
            <span className="flex min-w-0 flex-col gap-2">
              <span className="[overflow-wrap:anywhere]">
                <span className="font-medium">{c.title}</span>
                <span className="block text-caption text-muted-foreground">{whatHappened(c)}</span>
              </span>
              {c.decided && <Choice name="Decided" text={c.decided} />}
              {c.turned_down && <Choice name="Turned down" text={c.turned_down} />}
            </span>
          </Button>
        </li>
      ))}
    </Rows>
  );
}

export function MovedHere({ data, target }: { data: ProjectMap; target: Target }) {
  const { moved } = data;
  if (!moved || target.kind === "moved") return null;
  const cards = movedAt(data, target);
  const added = target.kind === "part" && moved.parts.includes(target.id);
  const turned = target.kind === "step" && moved.steps.includes(target.id);
  if (!cards.length && !added && !turned) return null;
  const first = cards.length > SHOWN + 1 ? cards.slice(0, SHOWN) : cards;
  const rest = cards.slice(first.length);
  return (
    <div className="rounded-[10px] border border-line bg-surface px-3 pt-2.5 pb-1">
      <Section title={`Since ${sinceWords(moved)}`}>
        {added && <p className="py-1.5 text-body">This part is new on the map.</p>}
        {turned && !cards.length && <p className="py-1.5 text-body">{movedWords(data, target)}.</p>}
        {first.length > 0 && <MovedCards cards={first} />}
        {rest.length > 0 && (
          <Fold title={count(rest.length, "more card")}>
            <MovedCards cards={rest} />
          </Fold>
        )}
      </Section>
    </div>
  );
}

function Places({ data, places, onGo }: { data: ProjectMap; places: Place[]; onGo: (target: Target) => void }) {
  return (
    <Rows>
      {places.map(({ target, name }) => (
        <Row
          key={`${target.kind} ${name}`}
          mark={isMarked(data, target) && <Dot said />}
          title={name}
          small={movedWords(data, target)}
          onClick={() => onGo(target)}
        />
      ))}
    </Rows>
  );
}

export function MovedPanel({ data, onGo }: { data: ProjectMap; onGo: (target: Target) => void }) {
  const road = movedOnRoad(data);
  const map = movedOnMap(data);
  return (
    <>
      {road.length > 0 && (
        <Section title="On the road">
          <Places data={data} places={road} onGo={onGo} />
        </Section>
      )}
      {map.length > 0 && (
        <Section title="On the map">
          <Places data={data} places={map} onGo={onGo} />
        </Section>
      )}
    </>
  );
}
