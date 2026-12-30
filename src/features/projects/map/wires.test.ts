import { describe, expect, it } from "vitest";

import { listOf, part } from "./mapFixtures";
import { routeLinks } from "./wires";

type Point = [number, number];

const rect = (l: number, t: number, r: number, b: number) => ({ l, t, r, b });

function strokes(d: string): Point[][] {
  const tokens = d.match(/[a-z]|-?\d*\.?\d+/gi) ?? [];
  const out: Point[][] = [];
  let command = "";
  let at = 0;
  let x = 0;
  let y = 0;
  const next = () => Math.round(Number(tokens[at++]) * 100) / 100;
  while (at < tokens.length) {
    if (/[a-z]/i.test(tokens[at])) command = tokens[at++];
    if (command === "H") x = next();
    else if (command === "V") y = next();
    else if (command === "M" || command === "L") [x, y] = [next(), next()];
    else throw new Error(`unexpected path command ${command} in ${d}`);
    if (command === "M") {
      out.push([]);
      command = "L";
    }
    out[out.length - 1].push([x, y]);
  }
  return out;
}

const line = (d: string) => strokes(d)[0];

function expectArrow(d: string) {
  const [wire, head] = strokes(d);
  const [from, end] = wire.slice(-2);
  expect(head).toHaveLength(3);
  expect(head[1]).toEqual(end);
  const along: Point = [Math.sign(end[0] - from[0]), Math.sign(end[1] - from[1])];
  const wings = [head[0], head[2]].map(([x, y]) => ({
    back: (end[0] - x) * along[0] + (end[1] - y) * along[1],
    side: (x - end[0]) * along[1] - (y - end[1]) * along[0],
  }));
  expect(wings[0].back).toBeGreaterThan(0);
  expect(wings[1].back).toBeGreaterThan(0);
  expect(wings[0].side * wings[1].side).toBeLessThan(0);
}

const parts = (...ids: string[]) => ids.map((id) => part(id, id.toUpperCase(), `part ${id}`));

type Rect = ReturnType<typeof rect>;

const chain = (list: ReturnType<typeof parts>, id: string): string[] => {
  const up = list.find((p) => p.id === id)?.in;
  return up ? [id, ...chain(list, up)] : [id];
};

const onEdge = ([x, y]: Point, r: Rect) =>
  x >= r.l - 0.5 && x <= r.r + 0.5 && y >= r.t - 0.5 && y <= r.b + 0.5 && [x - r.l, x - r.r, y - r.t, y - r.b].some((gap) => Math.abs(gap) <= 0.5);

const enters = ([x1, y1]: Point, [x2, y2]: Point, r: Rect) =>
  Math.min(x1, x2) < r.r - 0.5 && Math.max(x1, x2) > r.l + 0.5 && Math.min(y1, y2) < r.b - 0.5 && Math.max(y1, y2) > r.t + 0.5;

function drawn(links: string[], rects: Record<string, Rect>, list = parts(...Object.keys(rects))) {
  const wires = routeLinks(listOf(list, links), rects).filter((w) => w.d);
  for (const { from, to, d } of wires) {
    const points = line(d);
    const ends = [chain(list, from), chain(list, to)];
    const crossed = Object.keys(rects)
      .filter((id) => !ends.flat().includes(id))
      .filter((id) => points.slice(1).some((point, i) => enters(points[i], point, rects[id])));
    expect(crossed, `boxes crossed by ${from} > ${to}`).toEqual([]);
    expect(points.slice(1).every(([x, y], i) => x === points[i][0] || y === points[i][1]), `${from} > ${to} runs square`).toBe(true);
    expect(ends[0].some((id) => onEdge(points[0], rects[id])), `${from} > ${to} starts on its box`).toBe(true);
    expect(ends[1].some((id) => onEdge(points[points.length - 1], rects[id])), `${from} > ${to} ends on its box`).toBe(true);
  }
  return wires;
}

const names = (wires: { from: string; to: string }[]) => wires.map((w) => `${w.from} > ${w.to}`);

function only(links: string[], rects: Record<string, Rect>, list = parts(...Object.keys(rects))) {
  const wires = drawn(links, rects, list);
  expect(wires).toHaveLength(1);
  expectArrow(wires[0].d);
  return line(wires[0].d);
}

describe("routeLinks", () => {
  const side = { a: rect(0, 0, 100, 100), b: rect(150, 0, 250, 100) };

  it("gives one wire per link, in order, named by the link's ends", () => {
    const rects = { a: rect(0, 0, 100, 100), b: rect(150, 0, 250, 100), c: rect(0, 200, 100, 300) };
    const wires = routeLinks(listOf(parts("a", "b", "c"), ["a > b", "c > a"]), rects);
    expect(wires.map(({ from, to }) => [from, to])).toEqual([
      ["a", "b"],
      ["c", "a"],
    ]);
  });

  it("draws nothing for a map with no links", () => {
    expect(routeLinks(listOf(parts("a", "b")), side)).toEqual([]);
  });

  it("runs straight across between parts side by side, pointing the way the link does", () => {
    expect(only(["a > b"], side)).toEqual([
      [100, 50],
      [150, 50],
    ]);
    expect(only(["b > a"], side)).toEqual([
      [150, 50],
      [100, 50],
    ]);
  });

  it("runs straight down, or up, between parts one above the other", () => {
    const stacked = { a: rect(0, 0, 200, 60), b: rect(50, 100, 250, 160) };
    expect(only(["a > b"], stacked)).toEqual([
      [125, 60],
      [125, 100],
    ]);
    expect(only(["b > a"], stacked)).toEqual([
      [125, 100],
      [125, 60],
    ]);
  });

  it("turns twice when the parts share neither a row nor a column", () => {
    const apart = { a: rect(0, 0, 100, 60), b: rect(150, 200, 250, 300) };
    expect(only(["a > b"], apart)).toEqual([
      [100, 30],
      [122, 30],
      [122, 220],
      [150, 220],
    ]);
  });

  it("turns upward to a part that sits higher", () => {
    const apart = { a: rect(0, 200, 100, 300), b: rect(150, 0, 250, 60) };
    expect(only(["a > b"], apart)).toEqual([
      [100, 250],
      [122, 250],
      [122, 40],
      [150, 40],
    ]);
  });

  it("turns leftward to a part on the other side", () => {
    const apart = { a: rect(200, 0, 300, 60), b: rect(0, 200, 100, 300) };
    expect(only(["a > b"], apart)).toEqual([
      [200, 30],
      [178, 30],
      [178, 220],
      [100, 220],
    ]);
  });

  it("moves a second wire off a height the first one took", () => {
    const row = { a: rect(0, 0, 100, 200), b: rect(150, 0, 250, 200), c: rect(300, 0, 400, 200) };
    const [first, second] = routeLinks(listOf(parts("a", "b", "c"), ["a > b", "b > c"]), row);
    expect(line(first.d)).toEqual([
      [100, 100],
      [150, 100],
    ]);
    expect(line(second.d)).toEqual([
      [250, 118],
      [300, 118],
    ]);
  });

  const grouped = [part("g", "G", "a group"), part("x", "X", "left", { in: "g" }), part("y", "Y", "right", { in: "g" }), ...parts("z")];
  const crowded = { g: rect(0, 0, 300, 140), x: rect(10, 40, 140, 130), y: rect(160, 40, 290, 130), z: rect(400, 0, 500, 140) };

  it("starts from the group when a sibling is in the way", () => {
    expect(only(["x > z"], crowded, grouped)).toEqual([
      [300, 70],
      [400, 70],
    ]);
  });

  it("ends at the group when a sibling is in the way of the far end", () => {
    expect(only(["z > x"], crowded, grouped)).toEqual([
      [400, 70],
      [300, 70],
    ]);
  });

  it("stays on the part when its sibling is out of the way", () => {
    const clear = { ...crowded, y: rect(10, 140, 140, 230) };
    expect(only(["x > z"], clear, grouped)).toEqual([
      [140, 85],
      [400, 85],
    ]);
  });

  it("goes round a sibling, and not out to the group, when both ends share it", () => {
    const list = [
      part("g", "G", "a group"),
      part("x", "X", "first", { in: "g" }),
      part("m", "M", "between", { in: "g" }),
      part("y", "Y", "last", { in: "g" }),
    ];
    const rects = { g: rect(0, 0, 410, 160), x: rect(10, 40, 100, 140), m: rect(150, 40, 250, 140), y: rect(300, 40, 400, 140) };
    const way = only(["x > y"], rects, list);
    expect(onEdge(way[0], rects.x)).toBe(true);
    expect(onEdge(way[way.length - 1], rects.y)).toBe(true);
  });

  it.each([
    ["past a shorter box in the row", { a: rect(0, 0, 100, 200), c: rect(150, 60, 250, 140), b: rect(300, 0, 400, 200) }],
    ["through the gap under a row", { a: rect(0, 0, 100, 100), c: rect(150, 0, 250, 100), b: rect(300, 0, 400, 100), d: rect(0, 150, 400, 250) }],
    [
      "down the gap beside a column",
      { a: rect(100, 0, 300, 60), c: rect(100, 100, 300, 160), b: rect(100, 200, 300, 260), d: rect(0, 0, 50, 260), e: rect(350, 0, 400, 260) },
    ],
    ["around a box under the usual turn", { a: rect(0, 0, 100, 60), b: rect(150, 200, 250, 300), c: rect(110, 100, 140, 160) }],
  ] as [string, Record<string, Rect>][])("takes the free way %s", (_how, rects) => {
    only(["a > b"], rects);
  });

  it("takes the free way past a group standing between", () => {
    const list = [part("g", "G", "a group"), part("x", "X", "inside", { in: "g" }), ...parts("a", "b")];
    const rects = { a: rect(0, 0, 100, 140), g: rect(150, 40, 290, 140), x: rect(160, 60, 280, 130), b: rect(350, 0, 450, 140) };
    only(["a > b"], rects, list);
  });

  it("leaves a link off only when no way through exists, and keeps the others", () => {
    const walled = {
      a: rect(0, 0, 100, 100),
      b: rect(200, 200, 300, 300),
      e: rect(0, 400, 100, 500),
      over: rect(150, 150, 350, 202),
      under: rect(150, 298, 350, 350),
      left: rect(150, 200, 202, 300),
      right: rect(298, 200, 350, 300),
    };
    expect(names(drawn(["a > b", "a > e"], walled))).toEqual(["a > e"]);
  });

  it("draws every link of a whole map without crossing a box", () => {
    const list = [
      part("walker", "You", "left"),
      part("trail", "A trail", "middle"),
      part("place", "Places", "first", { in: "trail" }),
      part("signs", "Signs", "second", { in: "trail" }),
      part("weather", "Weather", "third", { in: "trail" }),
      part("atlas", "Other maps", "right"),
      part("base", "Underneath", "below"),
    ];
    const rects = {
      walker: rect(0, 0, 150, 300),
      trail: rect(200, 0, 800, 300),
      place: rect(212, 40, 400, 288),
      signs: rect(412, 40, 600, 288),
      weather: rect(612, 40, 788, 288),
      atlas: rect(850, 0, 1000, 300),
      base: rect(0, 330, 1000, 420),
    };
    const links = ["walker > trail", "trail > atlas", "atlas > signs", "walker > place", "walker > atlas"];
    expect(names(drawn(links, rects, list))).toEqual(links);
  });
});
