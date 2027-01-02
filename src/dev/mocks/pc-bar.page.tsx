import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Bar } from "@/pc/Bar";
import type { Ask, View } from "@/pc/bridge";

import { VIEWS } from "./pcBar/data";

export default function Mock() {
  const [search] = useSearchParams();
  const start = VIEWS[search.get("data") ?? "empty"] ?? VIEWS.empty;
  const [view, setView] = useState<View>(start.view);
  const [height, setHeight] = useState(400);
  const [visit, setVisit] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const ask = useCallback((a: Ask) => {
    if (a.do === "size") setHeight(a.height);
    if (a.do === "hide") setVisit((n) => n + 1);
    if (a.do === "stop") {
      clearTimeout(timer.current);
      setView((v) => ({ ...v, work: null }));
    }
    if (a.do === "run") {
      setView((v) => ({ ...v, work: { state: "running", id: a.id } }));
      timer.current = setTimeout(() => setView((v) => ({ ...v, work: VIEWS.real.view.work })), 2000);
    }
  }, []);
  return (
    <div className="flex h-full min-h-0 items-start justify-center overflow-hidden bg-raised p-4 pt-[clamp(16px,14vh,140px)]">
      <div className="max-h-full w-full max-w-[640px] overflow-hidden rounded-lg border border-line shadow-floating" style={{ height }}>
        <Bar key={visit} view={view} ask={ask} onWork={visit === 0 && start.onWork} />
      </div>
    </div>
  );
}
