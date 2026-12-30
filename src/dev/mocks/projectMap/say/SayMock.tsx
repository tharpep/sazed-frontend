import { useCallback, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import type { MapExtras } from "@/features/projects/map/extras";
import type { Target } from "@/features/projects/map/usePanelTrail";
import { cn } from "@/lib/utils";

import { projectMap } from "../data";
import { ProjectMapMock } from "../ProjectMapMock";
import { AllSaid } from "./AllSaid";
import { placeKey, placeOf, type Comment } from "./comments";
import { ClosedFold, SaidList } from "./Said";
import { SAY_SETS, type SaySet } from "./seeds";
import { SayField } from "./SayField";
import { SpeechMark } from "./SpeechMark";
import { useSay } from "./useSay";

const bringUp = (id: string) =>
  requestAnimationFrame(() => document.querySelector(`[data-comment="${id}"]`)?.scrollIntoView({ block: "nearest" }));

function Say({ set, panel, draft }: { set: SaySet; panel: string | null; draft: boolean }) {
  const base = useCallback(() => projectMap(set === "long" ? "worst" : "real"), [set]);
  const say = useSay(set, base, draft ? panel : null);
  const [answering, setAnswering] = useState<Comment | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const open = say.comments.filter((c) => !c.closed);
  const waits = open.some((c) => c.state === "asks");

  const answer = (comment: Comment) => {
    setAnswering(comment);
    field.current?.focus();
  };

  const onTarget = (target: Target) => (c: Comment) => "id" in target && c.on.kind === target.kind && c.on.id === target.id;

  const extras: MapExtras = {
    head: (show) => (
      <Button
        variant="ghost"
        aria-label={open.length ? `Comments, ${open.length} open${waits ? ", one waits for your answer" : ""}` : "Comments"}
        onClick={() => show({ kind: "comments" })}
        className="h-11 min-w-11 gap-1.5 rounded-full px-2.5 text-meta font-normal desk:h-9"
      >
        <SpeechMark waits={waits} className={cn(!waits && "fill-none")} />
        <span className="@max-[1100px]:hidden">Comments</span>
        {open.length > 0 && <span className="font-mono tabular-nums">{open.length}</span>}
      </Button>
    ),
    mark: (targets) => {
      const here = targets.flatMap((target) => open.filter(onTarget(target)));
      if (!here.length) return null;
      const asks = here.some((c) => c.state === "asks");
      return (
        <>
          <SpeechMark waits={asks} />
          <span className="sr-only">{asks ? "Sazed waits for your answer. " : "Has comments. "}</span>
        </>
      );
    },
    entry: open.length > 0 && (
      <li className="inline-flex items-center gap-1.5">
        <SpeechMark waits={false} className="size-3.5" />
        comment
      </li>
    ),
    panel: (data, target, onGo) => {
      const on = placeOf(data, target);
      if (!on) return {};
      const parts = { say, data, onAnswer: answer };
      const here = say.comments.filter(onTarget(target));
      const all = target.kind === "comments";
      return {
        title: all ? "Comments" : undefined,
        first: all ? (
          <AllSaid {...parts} onGo={onGo} />
        ) : (
          here.length > 0 && <div className="flex flex-col gap-1 border-b border-line pb-3">
            <SaidList title="You said" comments={here.filter((c) => !c.closed)} {...parts} />
            <ClosedFold comments={here.filter((c) => c.closed)} {...parts} />
          </div>
        ),
        footer: (
          <SayField
            key={placeKey(on)}
            say={say}
            on={on}
            field={field}
            answering={answering && placeKey(answering.on) === placeKey(on) ? answering : null}
            onStopAnswering={() => setAnswering(null)}
            onSent={bringUp}
          />
        ),
      };
    },
  };

  return <ProjectMapMock given={say.mapNow} extras={extras} panel={panel} />;
}

export function SayMock() {
  const [search] = useSearchParams();
  const set = useMemo(() => SAY_SETS.find((s) => s === search.get("data")) ?? "none", [search]);
  return <Say key={set} set={set} panel={search.get("open")} draft={search.has("draft")} />;
}
