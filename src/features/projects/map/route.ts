import type { Rect } from "./wires";

export type Point = [number, number];

const CLEAR = 4;
const INSET = 14;
const EDGE = 8;
const BEND = 40;
const SHARED = 0.6;

export function crosses([ax, ay]: Point, [bx, by]: Point, box: Rect, clear = 0): boolean {
  return (
    Math.max(ax, bx) > box.l - clear &&
    Math.min(ax, bx) < box.r + clear &&
    Math.max(ay, by) > box.t - clear &&
    Math.min(ay, by) < box.b + clear
  );
}

function lanes(edges: number[]): number[] {
  const sorted = [...new Set(edges)].sort((a, b) => a - b);
  return [sorted[0] - EDGE, ...sorted.slice(1).map((v, i) => (v + sorted[i]) / 2), sorted[sorted.length - 1] + EDGE];
}

interface Port {
  from: Point;
  to: Point;
  way: number;
  off: number;
}

const STEPS: Point[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

function ports(box: Rect, xs: number[], ys: number[]): Port[] {
  const cx = (box.l + box.r) / 2;
  const cy = (box.t + box.b) / 2;
  const across = (lo: number, hi: number, mid: number, list: number[]) => [mid, ...list.filter((v) => v > lo + INSET && v < hi - INSET)];
  const sideways = across(box.t, box.b, cy, ys).flatMap((y) => [
    { from: [box.r, y], to: [xs.find((x) => x > box.r)!, y], way: 0, off: Math.abs(y - cy) },
    { from: [box.l, y], to: [[...xs].reverse().find((x) => x < box.l)!, y], way: 2, off: Math.abs(y - cy) },
  ]);
  const upright = across(box.l, box.r, cx, xs).flatMap((x) => [
    { from: [x, box.b], to: [x, ys.find((y) => y > box.b)!], way: 1, off: Math.abs(x - cx) },
    { from: [x, box.t], to: [x, [...ys].reverse().find((y) => y < box.t)!], way: 3, off: Math.abs(x - cx) },
  ]);
  return [...sideways, ...upright] as Port[];
}

interface State {
  at: Point;
  way: number;
  cost: number;
  prev: State | null;
  end?: Point;
}

function push(queue: State[], state: State) {
  let at = queue.push(state) - 1;
  while (at > 0) {
    const up = (at - 1) >> 1;
    if (queue[up].cost <= state.cost) break;
    queue[at] = queue[up];
    at = up;
  }
  queue[at] = state;
}

function pop(queue: State[]): State {
  const first = queue[0];
  const last = queue.pop()!;
  let at = 0;
  while (queue.length > at * 2 + 1) {
    let child = at * 2 + 1;
    if (child + 1 < queue.length && queue[child + 1].cost < queue[child].cost) child++;
    if (queue[child].cost >= last.cost) break;
    queue[at] = queue[child];
    at = child;
  }
  if (queue.length) queue[at] = last;
  return first;
}

const key = ([x, y]: Point) => `${x},${y}`;
export const edgeKey = (a: Point, b: Point) => [key(a), key(b)].sort().join(" ");

function corners(points: Point[]): Point[] {
  return points.filter((p, i) => {
    const a = points[i - 1];
    const b = points[i + 1];
    return !a || !b || !((a[0] === p[0] && p[0] === b[0]) || (a[1] === p[1] && p[1] === b[1]));
  });
}

export function findRoute(from: Rect, to: Rect, blocks: Rect[], walls: Rect[], taken: Set<string>): Point[] | null {
  const all = [...blocks, ...walls, from, to];
  const xs = lanes(all.flatMap((r) => [r.l, r.r]));
  const ys = lanes(all.flatMap((r) => [r.t, r.b]));
  const solid = [...blocks, from, to];
  const free = (a: Point, b: Point) => !blocks.some((box) => crosses(a, b, box, CLEAR)) && !crosses(a, b, from) && !crosses(a, b, to);
  const stub = (p: Port) => p.to.every(Number.isFinite) && !solid.some((box) => crosses(p.from, p.to, box));

  const goals = new Map<string, Port[]>();
  for (const p of ports(to, xs, ys).filter(stub)) goals.set(key(p.to), [...(goals.get(key(p.to)) ?? []), p]);

  const queue: State[] = [];
  for (const p of ports(from, xs, ys).filter(stub)) {
    const start: State = { at: p.from, way: p.way, cost: 0, prev: null };
    push(queue, { at: p.to, way: p.way, cost: p.off + Math.abs(p.to[0] - p.from[0]) + Math.abs(p.to[1] - p.from[1]), prev: start });
  }

  const seen = new Set<string>();
  while (queue.length) {
    const state = pop(queue);
    if (state.end) {
      const points: Point[] = [state.end];
      for (let s: State | null = state.prev; s; s = s.prev) points.unshift(s.at);
      return corners(points);
    }
    const mark = `${key(state.at)}:${state.way}`;
    if (seen.has(mark)) continue;
    seen.add(mark);

    for (const p of goals.get(key(state.at)) ?? []) {
      const into = (p.way + 2) % 4;
      if (state.way !== p.way) {
        push(queue, { ...state, end: p.from, prev: state, cost: state.cost + p.off + (state.way === into ? 0 : BEND) });
      }
    }

    const i = xs.indexOf(state.at[0]);
    const j = ys.indexOf(state.at[1]);
    STEPS.forEach(([dx, dy], way) => {
      if (way === (state.way + 2) % 4) return;
      const x = xs[i + dx];
      const y = ys[j + dy];
      if (x === undefined || y === undefined) return;
      const next: Point = [x, y];
      if (!free(state.at, next)) return;
      const length = Math.abs(x - state.at[0]) + Math.abs(y - state.at[1]);
      const cost = state.cost + length * (taken.has(edgeKey(state.at, next)) ? 1 + SHARED : 1) + (way === state.way ? 0 : BEND);
      push(queue, { at: next, way, cost, prev: state });
    });
  }
  return null;
}

export function take(points: Point[], blocks: Rect[], walls: Rect[], ends: Rect[], taken: Set<string>) {
  const all = [...blocks, ...walls, ...ends];
  const xs = lanes(all.flatMap((r) => [r.l, r.r]));
  const ys = lanes(all.flatMap((r) => [r.t, r.b]));
  points.slice(1).forEach(([x, y], n) => {
    const [ax, ay] = points[n];
    const along = x === ax ? ys.filter((v) => v > Math.min(y, ay) && v < Math.max(y, ay)) : xs.filter((v) => v > Math.min(x, ax) && v < Math.max(x, ax));
    const stops: Point[] = (y < ay || x < ax ? [...along].reverse() : along).map((v) => (x === ax ? [x, v] : [v, y]));
    const path: Point[] = [[ax, ay], ...stops, [x, y]];
    path.slice(1).forEach((p, i) => taken.add(edgeKey(path[i], p)));
  });
}
