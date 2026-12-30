import { useRef, useState } from "react";

import type { Comment } from "@/api/comments";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { MapExtras } from "../extras";
import type { Target } from "../usePanelTrail";
import { AllSaid } from "./AllSaid";
import { READER_NAME, placeKey, placeOf } from "./comments";
import { ClosedFold, SaidList } from "./Said";
import { SayField } from "./SayField";
import { SpeechMark } from "./SpeechMark";
import type { Say } from "./useSay";

const bringUp = (id: string) =>
  requestAnimationFrame(() => document.querySelector(`[data-comment="${id}"]`)?.scrollIntoView?.({ block: "nearest" }));

const onTarget = (target: Target) => (c: Comment) => "id" in target && c.on.kind === target.kind && c.on.id === target.id;

export function useSayExtras(say: Say): MapExtras | undefined {
  const [answeringId, setAnswering] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  if (!say.heard) return undefined;

  const open = say.comments.filter((c) => !c.closed);
  const waits = open.some((c) => c.state === "asks");
  const answering = open.find((c) => c.id === answeringId && c.state === "asks") ?? null;

  const answer = (comment: Comment) => {
    setAnswering(comment.id);
    field.current?.focus();
  };

  return {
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
      const asking = here.find((c) => c.state === "asks");
      return (
        <>
          <SpeechMark waits={!!asking} />
          <span className="sr-only">{asking ? `${READER_NAME[asking.reader]} waits for your answer. ` : "Has comments. "}</span>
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
      const asked = answering && (all || placeKey(answering.on) === placeKey(on)) ? answering : null;
      const to = asked?.on ?? on;
      return {
        title: all ? "Comments" : undefined,
        first: all ? (
          <AllSaid {...parts} onGo={onGo} />
        ) : (
          here.length > 0 && (
            <div className="flex flex-col gap-1 border-b border-line pb-3">
              <SaidList title="You said" comments={here.filter((c) => !c.closed)} {...parts} />
              <ClosedFold comments={here.filter((c) => c.closed)} {...parts} />
            </div>
          )
        ),
        footer: (
          <SayField
            key={placeKey(to)}
            say={say}
            on={to}
            field={field}
            answering={asked}
            onStopAnswering={() => setAnswering(null)}
            onSent={bringUp}
          />
        ),
      };
    },
  };
}
