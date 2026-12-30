import type { MapList } from "@/api/projectMap";

import { under } from "./model";

export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface Wire {
  from: string;
  to: string;
  d: string;
}

const NUDGES = [0, 18, -18, 36, -36, 54, -54];

function tip(x: number, y: number, across: number, down: number): string {
  return `M${x - across * 7 - down * 5} ${y - down * 7 - across * 5}L${x} ${y}L${x - across * 7 + down * 5} ${y - down * 7 + across * 5}`;
}

export function routeLinks(map: MapList, rects: Record<string, Rect>): Wire[] {
  const used: number[] = [];
  const parent = (id: string) => map.parts.find((p) => p.id === id)?.in ?? null;

  const free = (lo: number, hi: number) => {
    let y = (lo + hi) / 2;
    const nudge = NUDGES.find((d) => y + d >= lo && y + d <= hi && used.every((u) => Math.abs(u - y - d) > 14));
    y += nudge ?? 0;
    used.push(y);
    return y;
  };

  const blocked = (id: string, a: Rect, b: Rect) => {
    const up = parent(id);
    if (!up) return false;
    const lo = Math.min(a.r, b.r);
    const hi = Math.max(a.l, b.l);
    return map.parts.some((k) => {
      const box = rects[k.id];
      return k.in === up && k.id !== id && box && box.l >= lo && box.r <= hi && box.t < a.b && box.b > a.t;
    });
  };

  const climb = (id: string, other: string, towards: Rect): string => {
    const up = parent(id);
    if (!up || !rects[up] || under(map, up).includes(other) || !blocked(id, rects[id], towards)) return id;
    return climb(up, other, towards);
  };

  return map.links.flatMap((link) => {
    const [from, to] = link.split(" > ");
    if (!rects[from] || !rects[to]) return [];
    const i = climb(from, to, rects[to]);
    const j = climb(to, i, rects[i]);
    const a = rects[i];
    const b = rects[j];
    return [{ from, to, d: path(a, b, free) }];
  });
}

function path(a: Rect, b: Rect, free: (lo: number, hi: number) => number): string {
  if (a.r <= b.l || b.r <= a.l) {
    const forward = a.r <= b.l;
    const x1 = forward ? a.r : a.l;
    const x2 = forward ? b.l : b.r;
    const way = forward ? 1 : -1;
    const lo = Math.max(a.t, b.t) + 14;
    const hi = Math.min(a.b, b.b) - 14;
    if (lo <= hi) {
      const y = free(lo, hi);
      return `M${x1} ${y}H${x2}${tip(x2, y, way, 0)}`;
    }
    const y1 = free(a.t + 16, a.b - 16);
    const y2 = a.b < b.t ? b.t + 20 : b.b - 20;
    return `M${x1} ${y1}H${x1 + way * 22}V${y2}H${x2}${tip(x2, y2, way, 0)}`;
  }
  const x = (Math.max(a.l, b.l) + Math.min(a.r, b.r)) / 2;
  return a.b <= b.t ? `M${x} ${a.b}V${b.t}${tip(x, b.t, 0, 1)}` : `M${x} ${a.t}V${b.b}${tip(x, b.b, 0, -1)}`;
}
