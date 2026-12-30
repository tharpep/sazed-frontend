import type { ReactNode } from "react";

import type { ProjectMap } from "@/api/projectMap";

import { Square } from "./Box";
import { Dot } from "./Dot";
import { Glyph } from "./Glyph";
import { childrenOf, partState, waitsOnYou } from "./model";
import { anyMarked } from "./moved";

function Entry({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      {mark}
      {children}
    </li>
  );
}

export function MapKey({ data, extra }: { data: ProjectMap; extra?: ReactNode }) {
  const map = data.map!;
  const cards = data.cards.map((c) => c.status);
  const { steps } = data.road;
  const stalled = cards.includes("stalled");
  const building = cards.includes("in_flight") || steps.some((s) => s.status === "in_flight");
  const now =
    cards.includes("needs_me") ||
    steps.some((s) => waitsOnYou(s, data.waits)) ||
    map.parts.some((p) => partState(data, p.id) === "needs_me");
  const later = steps.some((s) => s.later);
  const bare = map.parts.some((p) => !childrenOf(map, p.id).length && partState(data, p.id) === "none");
  return (
    <ul aria-label="Key" className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-3.5 text-meta text-ink-2">
      <Entry mark={<Square status="done" />}>finished card</Entry>
      <Entry mark={<Square status="next" />}>open</Entry>
      {stalled && <Entry mark={<Square status="stalled" />}>started, not moving</Entry>}
      {bare && <Entry mark={<i className="h-3 w-4 rounded-[3px] border border-dashed border-ink-2" />}>nothing finished yet</Entry>}
      {building && <Entry mark={<Glyph look="in_flight" size="sm" />}>being built</Entry>}
      {now && <Entry mark={<Glyph look="needs_me" size="sm" />}>needs you now</Entry>}
      {later && <Entry mark={<Glyph look="later" size="sm" />}>needs you later</Entry>}
      {steps.some((s) => s.status === "blocked") && <Entry mark={<Glyph look="blocked" size="sm" />}>blocked</Entry>}
      {anyMarked(data) && (
        <Entry
          mark={
            <>
              <Dot />
              <Square status="done" moved />
            </>
          }
        >
          moved since your last visit
        </Entry>
      )}
      {extra}
    </ul>
  );
}
