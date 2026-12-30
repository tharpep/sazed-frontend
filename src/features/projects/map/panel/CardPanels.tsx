import type { MapCard, PastEntry, ProjectMap } from "@/api/projectMap";

import { count, day } from "../words";
import { CardRows, Fold, Section, newestFirst } from "./rows";

const finishedOf = (data: ProjectMap, entry: PastEntry): MapCard[] =>
  newestFirst(data.cards.filter((c) => c.status === "done" && entry.cards.includes(c.id)));

export const looseCards = (data: ProjectMap) => data.cards.filter((c) => !c.step && c.status !== "done");

export function PastPanel({ data, entry }: { data: ProjectMap; entry: PastEntry }) {
  const cards = finishedOf(data, entry);
  return (
    <>
      {entry.date && <p className="text-body text-ink-2">{day(entry.date)}</p>}
      {cards.length > 0 && (
        <Section title={`Finished · ${cards.length}`}>
          <CardRows cards={cards} />
        </Section>
      )}
    </>
  );
}

export function EarlierPanel({ data }: { data: ProjectMap }) {
  const since = day(data.past.find((e) => e.date)?.date ?? null);
  const listed = new Set(data.past.flatMap((e) => e.cards));
  const rest = newestFirst(data.cards.filter((c) => c.status === "done" && !listed.has(c.id)));
  return (
    <>
      {data.past.length > 0 && (
        <p className="text-body text-ink-2">
          {count(data.past.length, "milestone")}
          {since && ` since ${since}`}, newest first.
        </p>
      )}
      <div className="flex flex-col">
        {[...data.past].reverse().map((entry) => (
          <Fold key={entry.id} title={entry.title} aside={day(entry.date)}>
            <CardRows cards={finishedOf(data, entry)} />
          </Fold>
        ))}
        {rest.length > 0 && (
          <Fold title={`Outside a milestone · ${rest.length}`}>
            <CardRows cards={rest} />
          </Fold>
        )}
      </div>
    </>
  );
}

const LOOSE = [
  ["needs_me", "Needs you"],
  ["in_flight", "Being built"],
  ["stalled", "Started, not moving"],
  ["next", "Waiting"],
] as const;

export function LoosePanel({ data }: { data: ProjectMap }) {
  const cards = looseCards(data);
  return (
    <>
      <p className="text-body text-ink-2">Small faults and ideas nobody has put in the order yet.</p>
      {LOOSE.map(([status, title]) => {
        const found = cards.filter((c) => c.status === status);
        return (
          found.length > 0 && (
            <Section key={status} title={`${title} · ${found.length}`}>
              <CardRows cards={found} />
            </Section>
          )
        );
      })}
    </>
  );
}
