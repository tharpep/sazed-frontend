import { useLayoutEffect, useState, type RefObject } from "react";

import type { MapList } from "@/api/projectMap";

import { routeLinks, type Rect } from "./wires";

function measure(box: HTMLElement, map: MapList): string {
  const origin = box.getBoundingClientRect();
  const rects: Record<string, Rect> = {};
  for (const el of box.querySelectorAll<HTMLElement>("[data-part]")) {
    const r = el.getBoundingClientRect();
    if (r.width) rects[el.dataset.part!] = { l: r.left - origin.left, t: r.top - origin.top, r: r.right - origin.left, b: r.bottom - origin.top };
  }
  return routeLinks(map, rects)
    .map((w) => w.d)
    .join("");
}

export function useWires(box: RefObject<HTMLDivElement | null>, map: MapList): string {
  const [path, setPath] = useState("");

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const draw = () => setPath(measure(el, map));
    draw();
    document.fonts?.ready.then(draw);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(draw);
    watch.observe(el);
    for (const part of el.querySelectorAll("[data-part]")) watch.observe(part);
    return () => watch.disconnect();
  }, [box, map]);

  return path;
}
