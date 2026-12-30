import type { MapList } from "@/api/projectMap";

import { spread, type Line } from "./lanes";
import { under } from "./model";
import { crosses, findRoute, take, type Point } from "./route";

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
  bent: boolean;
  ends: [string, string];
}

const NUDGES = [0, 18, -18, 36, -36, 54, -54];

function tip(x: number, y: number, across: number, down: number): string {
  return `M${x - across * 7 - down * 5} ${y - down * 7 - across * 5}L${x} ${y}L${x - across * 7 + down * 5} ${y - down * 7 + across * 5}`;
}

function draw(points: Point[]): string {
  const [x, y] = points[0];
  const moves = points.slice(1).map(([px, py], n) => (py === points[n][1] ? `H${px}` : `V${py}`));
  const [ex, ey] = points[points.length - 1];
  const [bx, by] = points[points.length - 2];
  return `M${x} ${y}${moves.join("")}${tip(ex, ey, Math.sign(ex - bx), Math.sign(ey - by))}`;
}

export function routeLinks(map: MapList, rects: Record<string, Rect>): Wire[] {
  const used: number[] = [];
  const taken = new Set<string>();
  const parent = (id: string) => map.parts.find((p) => p.id === id)?.in ?? null;
  const holders = (id: string): string[] => {
    const up = parent(id);
    return up ? [up, ...holders(up)] : [];
  };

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

  const join = (i: string, j: string): Line | null => {
    const ends = [rects[i], rects[j]];
    const above = new Set([...holders(i), ...holders(j)]);
    const inside = new Set([...under(map, i), ...under(map, j)]);
    const boxes = (ids: string[]) => ids.flatMap((id) => (rects[id] ? [rects[id]] : []));
    const all = map.parts.map((p) => p.id).filter((id) => !above.has(id));
    const blocks = boxes(all.filter((id) => !inside.has(id)));
    const walls = boxes([...above]);
    const straight = path(ends[0], ends[1], free);
    const clear = straight.slice(1).every((p, n) => !blocks.some((box) => crosses(straight[n], p, box)));
    const points = clear ? straight : findRoute(ends[0], ends[1], blocks, walls, taken);
    if (!points) return null;
    take(points, blocks, walls, ends, taken);
    return { points, end: j, from: ends[0], to: ends[1], solid: boxes(all), walls };
  };

  const found = map.links.flatMap((link) => {
    const [from, to] = link.split(" > ");
    if (!rects[from] || !rects[to]) return [];
    const i = climb(from, to, rects[to]);
    const j = climb(to, i, rects[i]);
    const line = join(i, j);
    return line ? [{ from, to, ends: [i, j] as [string, string], line }] : [];
  });
  spread(found.map((f) => f.line));
  return found.map(({ from, to, ends, line }) => ({ from, to, ends, bent: line.points.length > 2, d: draw(line.points) }));
}

function path(a: Rect, b: Rect, free: (lo: number, hi: number) => number): Point[] {
  if (a.r <= b.l || b.r <= a.l) {
    const forward = a.r <= b.l;
    const x1 = forward ? a.r : a.l;
    const x2 = forward ? b.l : b.r;
    const lo = Math.max(a.t, b.t) + 14;
    const hi = Math.min(a.b, b.b) - 14;
    if (lo <= hi) {
      const y = free(lo, hi);
      return [[x1, y], [x2, y]];
    }
    const y1 = free(a.t + 16, a.b - 16);
    const y2 = a.b < b.t ? b.t + 20 : b.b - 20;
    const x = x1 + (forward ? 22 : -22);
    return [[x1, y1], [x, y1], [x, y2], [x2, y2]];
  }
  const x = (Math.max(a.l, b.l) + Math.min(a.r, b.r)) / 2;
  const down = a.b <= b.t;
  return [[x, down ? a.b : a.t], [x, down ? b.t : b.b]];
}
