import { useLayoutEffect, useState, type RefObject } from "react";

import type { MapList } from "@/api/projectMap";

import { routeLinks, type Rect, type Wire } from "./wires";

function measure(box: HTMLElement, map: MapList): Wire[] {
  const lines = box.querySelector("svg[data-lines]");
  if (lines && getComputedStyle(lines).display === "none") return [];
  const origin = box.getBoundingClientRect();
  const rects: Record<string, Rect> = {};
  for (const el of box.querySelectorAll<HTMLElement>("[data-part]")) {
    const r = el.getBoundingClientRect();
    if (r.width) rects[el.dataset.part!] = { l: r.left - origin.left, t: r.top - origin.top, r: r.right - origin.left, b: r.bottom - origin.top };
  }
  return routeLinks(map, rects);
}

export function useWires(box: RefObject<HTMLDivElement | null>, map: MapList): Wire[] {
  const [wires, setWires] = useState<Wire[]>([]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => {
      const next = measure(el, map);
      setWires((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    };
    draw();
    document.fonts?.ready.then(draw);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(draw);
    watch.observe(el);
    for (const part of el.querySelectorAll("[data-part]")) watch.observe(part);
    return () => watch.disconnect();
  }, [box, map]);

  return wires;
}
