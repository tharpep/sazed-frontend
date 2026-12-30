import { useEffect, useRef, useState, type FocusEvent, type PointerEvent } from "react";

import type { ProjectMap } from "@/api/projectMap";

import { stepsOn, under } from "./model";

export interface Dim {
  part: (id: string) => boolean;
  step: (id: string) => boolean;
}

const never = () => false;

export function useLit(data: ProjectMap | null, off: boolean) {
  const [lit, setLit] = useState<string | null>(null);
  const point = (e: FocusEvent | PointerEvent) =>
    setLit((e.target as Element).closest<HTMLElement>("[data-lit]")?.dataset.lit ?? null);

  const pressed = useRef(false);
  useEffect(() => {
    const down = () => (pressed.current = true);
    const tab = (e: KeyboardEvent) => e.key === "Tab" && (pressed.current = false);
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", tab, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", tab, true);
    };
  }, []);

  const handlers = {
    onPointerOver: (e: PointerEvent) => e.pointerType === "mouse" && point(e),
    onPointerLeave: () => setLit(null),
    onFocus: (e: FocusEvent) => !pressed.current && point(e),
  };

  const dim: Dim = { part: never, step: never };
  const map = data?.map;
  if (!off && map && lit) {
    const [kind, id] = lit.split(":");
    if (kind === "step") {
      const hits = new Set(data.road.steps.find((s) => s.id === id)?.parts.flatMap((p) => under(map, p)));
      if (hits.size) dim.part = (part) => !hits.has(part);
    } else {
      const on = new Set(under(map, id).flatMap((p) => stepsOn(data, p).map((s) => s.id)));
      if (on.size) dim.step = (step) => !on.has(step);
    }
  }
  return { dim, handlers };
}
