import { useRef, useState } from "react";

import type { Comment } from "@/api/comments";

import type { MapExtras } from "../extras";
import type { Target } from "../usePanelTrail";
import { AllSaid } from "./AllSaid";
import { CommentsButton } from "./CommentsButton";
import { READER_NAME, nowAt, placeKey, placeOf } from "./comments";
import { ClosedFold, SaidList } from "./Said";
import { SayField } from "./SayField";
import { SpeechMark } from "./SpeechMark";
import type { Say } from "./useSay";

const bringUp = (id: string) =>
  requestAnimationFrame(() => document.querySelector(`[data-comment="${id}"]`)?.scrollIntoView?.({ block: "nearest" }));

const onTarget = (target: Target) => (c: Comment) =>
  "id" in target && c.on.id === target.id && (c.on.kind === target.kind || (target.kind === "past" && c.on.kind === "step"));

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
    head: (show) => <CommentsButton waits={waits} count={open.length} onClick={() => show({ kind: "comments" })} />,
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
      const asked = answering && (all || placeKey(nowAt(data, answering.on)) === placeKey(on)) ? answering : null;
      const to = asked ? nowAt(data, asked.on) : on;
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
            onStopAnswering={() => setAnswering((was) => (was === asked?.id ? null : was))}
            onSent={bringUp}
          />
        ),
      };
    },
  };
}
