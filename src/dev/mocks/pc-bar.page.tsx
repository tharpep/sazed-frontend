import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Bar } from "@/pc/Bar";
import type { Ask, View } from "@/pc/bridge";

import { PORT, VIEWS } from "./pcBar/data";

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
    if (a.do === "hush") {
      clearTimeout(timer.current);
      setView((v) => ({ ...v, talk: v.talk.map((t) => (t.state === "thinking" || t.state === "starting" ? { ...t, state: "stopped" } : t)) }));
    }
    if (a.do === "ask") {
      const said = (length: number, state: "thinking" | "done") =>
        setView((v) => ({ ...v, talk: [...v.talk.slice(0, -1), { asked: a.text, said: PORT.said.slice(0, length), state, why: "" }] }));
      setView((v) => ({ ...v, talk: [...(a.more ? v.talk : []), { asked: a.text, said: "", state: "thinking", why: "" }] }));
      const write = (length: number) => {
        said(length, length < PORT.said.length ? "thinking" : "done");
        if (length < PORT.said.length) timer.current = setTimeout(() => write(length + 8), 80);
      };
      timer.current = setTimeout(() => write(8), 1000);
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
