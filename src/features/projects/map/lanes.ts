import type { Point } from "./route";
import type { Rect } from "./wires";

const CLEAR = 3;
const APART = 6;
const REACH = 24;
const PORT = 8;

export interface Line {
  points: Point[];
  end: string;
  from: Rect;
  to: Rect;
  solid: Rect[];
  walls: Rect[];
}

interface Lane {
  at: number;
  lo: number;
  hi: number;
  end: string;
}

type Axis = 0 | 1;

const across = (r: Rect, axis: Axis) => (axis === 0 ? [r.l, r.r] : [r.t, r.b]);

function span(points: Point[], k: number, axis: Axis): [number, number] {
  const a = points[k][1 - axis];
  const b = points[k + 1][1 - axis];
  return [Math.min(a, b), Math.max(a, b)];
}

function room(line: Line, k: number, axis: Axis): [number, number] {
  const at = line.points[k][axis];
  const [lo, hi] = span(line.points, k, axis);
  let min = at - REACH;
  let max = at + REACH;
  const beside = (r: Rect) => {
    const [from, to] = across(r, axis === 0 ? 1 : 0);
    return from < hi && to > lo;
  };
  const keepOff = (edge: number) => {
    if (edge <= at) min = Math.max(min, edge + CLEAR);
    else max = Math.min(max, edge - CLEAR);
  };
  for (const box of line.solid.filter(beside)) {
    const [start, end] = across(box, axis);
    if (start < at && end > at) return [at, at];
    keepOff(end <= at ? end : start);
  }
  for (const wall of line.walls.filter(beside)) across(wall, axis).forEach(keepOff);
  const ports = [k === 0 ? line.from : null, k === line.points.length - 2 ? line.to : null];
  for (const box of ports) {
    if (!box) continue;
    const [start, end] = across(box, axis);
    min = Math.max(min, start + PORT);
    max = Math.min(max, end - PORT);
  }
  return min <= max ? [min, max] : [at, at];
}

function choose(at: number, [min, max]: [number, number], near: Lane[], end: string): number {
  const closest = (lanes: Lane[]) =>
    lanes.filter((l) => l.at >= min && l.at <= max).sort((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0];
  const mate = closest(near.filter((l) => l.end === end));
  if (mate) return mate.at;
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const start = clamp(at);
  for (let step = 0; step <= max - min + 1; step++) {
    const found = [clamp(start - step), clamp(start + step)].find((v) => near.every((l) => Math.abs(l.at - v) >= APART));
    if (found !== undefined) return found;
  }
  return closest(near)?.at ?? start;
}

function place(lines: Line[], axis: Axis) {
  const taken: Lane[] = [];
  const movable: { line: Line; k: number; length: number }[] = [];
  for (const line of lines) {
    for (let k = 0; k < line.points.length - 1; k++) {
      if (line.points[k][axis] !== line.points[k + 1][axis]) continue;
      const [lo, hi] = span(line.points, k, axis);
      if (line.points.length === 2) taken.push({ at: line.points[k][axis], lo, hi, end: line.end });
      else movable.push({ line, k, length: hi - lo });
    }
  }
  for (const { line, k } of movable.sort((a, b) => b.length - a.length)) {
    const [lo, hi] = span(line.points, k, axis);
    const near = taken.filter((l) => l.lo <= hi && l.hi >= lo);
    const at = choose(line.points[k][axis], room(line, k, axis), near, line.end);
    line.points[k][axis] = at;
    line.points[k + 1][axis] = at;
    taken.push({ at, lo, hi, end: line.end });
  }
}

export function spread(lines: Line[]) {
  place(lines, 0);
  place(lines, 1);
}
