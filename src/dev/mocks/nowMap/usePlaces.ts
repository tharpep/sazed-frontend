import { useLayoutEffect, useRef, useState, type RefObject } from "react";

import type { ProjectFrame } from "./place";

const TWO_FROM = 760;
const THREE_FROM = 1560;

const columnsFor = (width: number) => (width >= THREE_FROM ? 3 : width >= TWO_FROM ? 2 : 1);

export function useColumns(ref: RefObject<HTMLElement | null>): number {
  const [columns, setColumns] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setColumns(columnsFor(el.clientWidth));
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, [ref]);
  return columns;
}

function roughHeight(f: ProjectFrame): number {
  const boxes = [...f.boxes.map((b) => 1 + Math.min(4, b.waits.length) * 1.3), ...(f.loose.length ? [1 + Math.min(4, f.loose.length) * 1.3] : [])];
  let rows = 0;
  for (let i = 0; i < boxes.length; i += 2) rows += Math.max(boxes[i], boxes[i + 1] ?? 0);
  return 1.5 + f.units.length * 2 + rows;
}

export function usePlaces(frames: ProjectFrame[], columns: number): ProjectFrame[][] {
  const kept = useRef<{ columns: number; at: Map<string, number> }>({ columns: 0, at: new Map() });
  if (kept.current.columns !== columns) kept.current = { columns, at: new Map() };
  const { at } = kept.current;
  const here = new Map(frames.map((f) => [f.slug, f]));
  for (const slug of at.keys()) if (!here.has(slug)) at.delete(slug);

  const tall = Array.from({ length: columns }, () => 0);
  for (const [slug, column] of at) tall[column] += roughHeight(here.get(slug)!);
  for (const f of frames) {
    if (at.has(f.slug)) continue;
    const column = tall.indexOf(Math.min(...tall));
    at.set(f.slug, column);
    tall[column] += roughHeight(f);
  }
  return tall.map((_, column) => [...at].filter(([, c]) => c === column).map(([slug]) => here.get(slug)!));
}
