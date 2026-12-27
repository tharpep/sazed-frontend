import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { ResolvedMap } from "@/api/plans";
import { agentStackPlan } from "@/dev/mocks/planMap/agentStack";
import { forwardPlan } from "@/dev/mocks/planMap/forward";
import { serveMap, type DraftStop } from "@/dev/mocks/planMap/model";
import { p29Plan } from "@/dev/mocks/planMap/p29";
import { worstPlan } from "@/dev/mocks/planMap/worst";
import { STOPS_PER_LANE } from "@/features/plans/map/model";
import served from "@/features/plans/map/served-map.json";

import { getWidget } from "./catalog";
import { PlanMapWidget } from "./PlanMapWidget";

const { props: schema, describe: describeCard } = getWidget("PlanMapWidget")!;

const stopsOf = (lane: string, n: number): DraftStop[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${lane}-${i + 1}`, lane, title: `Stop ${i + 1}`, status: "next" as const }));

const draw = (map: ResolvedMap | null) => renderToStaticMarkup(createElement(PlanMapWidget, { slug: "p31", version: 4, title: "Plan 31", map }));

const lane = (html: string, id: string) => html.split('data-lane="').find((part) => part.startsWith(`${id}"`))!;
const squares = (html: string) => html.match(/role="img"/g)?.length ?? 0;
const text = (html: string) => html.replace(/<[^>]*>/g, "");
const props = (map: unknown) => ({ slug: "p31", version: 4, map });

describe("plan map card lane clamp", () => {
  const map = serveMap(
    [
      { id: "long", name: "Long" },
      { id: "exact", name: "Exact" },
      { id: "short", name: "Short" },
    ],
    [...stopsOf("long", STOPS_PER_LANE + 5), ...stopsOf("exact", STOPS_PER_LANE), ...stopsOf("short", 3)],
    []
  );
  const el = draw(map);

  it("shows the limit and +N for a lane over it", () => {
    expect(squares(lane(el, "long"))).toBe(STOPS_PER_LANE);
    expect(text(lane(el, "long"))).toContain("+5");
  });

  it("shows no +N for a lane exactly at the limit", () => {
    expect(squares(lane(el, "exact"))).toBe(STOPS_PER_LANE);
    expect(text(lane(el, "exact"))).not.toMatch(/\+\d/);
  });

  it("shows every stop and no +N for a lane under it", () => {
    expect(squares(lane(el, "short"))).toBe(3);
    expect(text(lane(el, "short"))).not.toMatch(/\+\d/);
  });

  it("shows a +N for the one lane over the limit and no other", () => {
    expect(text(el).match(/\+\d+/g)).toEqual(["+5"]);
  });
});

describe("PlanMapWidget schema", () => {
  const fixtures = [p29Plan, agentStackPlan, forwardPlan, worstPlan];

  it("accepts each served map fixture", () => {
    for (const plan of fixtures) expect(schema.safeParse(props(plan.map)).success, plan.slug).toBe(true);
  });

  it("accepts a title that is absent, null or set", () => {
    const map = p29Plan.map;
    expect(schema.safeParse({ slug: "p29", version: 1, map }).success).toBe(true);
    expect(schema.safeParse({ slug: "p29", version: 1, title: null, map }).success).toBe(true);
    expect(schema.safeParse({ slug: "p29", version: 1, title: "Plan 29", map }).success).toBe(true);
  });

  it("refuses a stop with no resolved block", () => {
    const { resolved: _resolved, ...bare } = p29Plan.map!.stops[0];
    expect(schema.safeParse(props({ ...p29Plan.map, stops: [bare] })).success).toBe(false);
  });

  it("refuses an unknown status", () => {
    const first = p29Plan.map!.stops[0];
    const stops = [{ ...first, resolved: { ...first.resolved, status: "paused" } }];
    expect(schema.safeParse(props({ ...p29Plan.map, stops })).success).toBe(false);
  });

  it("accepts the map a real plan was served", () => {
    expect(schema.safeParse(props(served.map)).success).toBe(true);
  });

  it("says a plan has no map yet instead of failing", () => {
    expect(schema.safeParse(props(null)).success).toBe(true);
    expect(text(draw(null))).toContain("This plan has no map yet.");
    expect(describeCard({ slug: "p31", version: 4, map: null } as never)).toBe("Plan map p31: no map yet");
  });

  it("describes one stop that needs Pryce in the singular", () => {
    const map = serveMap(
      [{ id: "a", name: "A" }],
      [{ id: "s", lane: "a", title: "S", links: ["section:s"], cards: [{ id: "item:1", title: "C", stage: "needs_me" }] }],
      []
    );
    expect(describeCard({ slug: "p31", version: 4, map } as never)).toBe("Plan map p31: 1 stop · 1 needs you");
  });
});
