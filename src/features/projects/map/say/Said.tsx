import { useState, type MouseEvent } from "react";

import type { Change, Comment } from "@/api/comments";
import type { ProjectMap } from "@/api/projectMap";
import { Button } from "@/components/ui/button";
import { ago } from "@/features/automations/format";
import { cn } from "@/lib/utils";

import { Glyph } from "../Glyph";
import { CardRows, Fold, Rows, Section } from "../panel/rows";
import { STATE_LOOK, answerOf, backLine, calledThen, changeLine, nameNow, stateWords, withSazed } from "./comments";
import type { Say } from "./useSay";

const SHOWN = 3;
const ACTION_CLASS = "h-11 text-meta font-normal desk:h-8";
const CHOICE_CLASS = "h-auto min-h-11 max-w-full shrink justify-start py-1.5 text-left text-meta font-normal whitespace-normal desk:min-h-8";

const TONE_CLASS = { asks: "text-warn", failed: "text-err" } as Record<string, string>;

function Changes({ data, changes }: { data: ProjectMap; changes: Change[] }) {
  const lines = changes.map(changeLine).filter((line) => line !== null);
  const filed = changes.flatMap((change) => (change.kind === "card" ? data.cards.filter((c) => c.id === change.card.id) : []));
  return (
    <>
      {lines.length > 0 && (
        <dl className="flex flex-col gap-1.5">
          {lines.map(([what, line]) => (
            <div key={what + line}>
              <dt className="text-caption text-muted-foreground">{what}</dt>
              <dd className="text-body [overflow-wrap:anywhere]">{line}</dd>
            </div>
          ))}
        </dl>
      )}
      {filed.length > 0 && <CardRows cards={filed} />}
    </>
  );
}

interface SaidProps {
  say: Say;
  data: ProjectMap;
  comment: Comment;
  where?: string;
  onAnswer: (comment: Comment) => void;
}

export function Said({ say, data, comment, where, onAnswer }: SaidProps) {
  const { id, state, changes, undone, closed, reader } = comment;
  const then = calledThen(data, comment);
  const answer = answerOf(comment);
  const press = comment.press ? data.cards.filter((c) => c.id === comment.press) : [];
  const canUndo = changes.length > 0 && !undone && !closed;
  const canAct = closed || !withSazed(comment);
  const running = say.running(id);
  const [width, setWidth] = useState(0);
  const pressed = (act: string, label: string, word: string, run: (act: string) => void) => ({
    disabled: !!running,
    style: running === act ? { minWidth: width } : undefined,
    onClick: (e: MouseEvent<HTMLElement>) => {
      setWidth(e.currentTarget.offsetWidth);
      run(act);
    },
    children: running === act ? word : label,
  });
  return (
    <li data-comment={id} className="flex scroll-my-3 flex-col gap-2 py-3 first:pt-1.5">
      <div>
        <p className="text-body whitespace-pre-line text-ink-2 [overflow-wrap:anywhere]">{comment.text}</p>
        <p className="text-caption text-muted-foreground [overflow-wrap:anywhere]">
          {[where, ago(comment.at), then && `the box was called ${then} then`].filter(Boolean).join(" · ")}
        </p>
      </div>
      {comment.picked && <p className="text-body text-ink-2 [overflow-wrap:anywhere]">You answered: {comment.picked}</p>}
      <div className="grid grid-cols-[14px_minmax(0,1fr)] gap-x-2 gap-y-1">
        <span aria-hidden="true" className="grid h-[18px] place-items-center">
          <Glyph look={undone ? "next" : STATE_LOOK[state]} size="sm" />
        </span>
        <p role="status" className={cn("text-meta font-medium", TONE_CLASS[state] ?? "text-ink")}>
          {stateWords(comment)}
        </p>
        <div className="col-start-2 flex min-w-0 flex-col gap-2 empty:hidden">
          {undone ? (
            <p className="text-body">{backLine(data, changes)}</p>
          ) : (
            <>
              {answer && <p className="text-body whitespace-pre-line [overflow-wrap:anywhere]">{answer}</p>}
              {changes.length > 0 && <Changes data={data} changes={changes} />}
              {press.length > 0 && <CardRows cards={press} />}
            </>
          )}
          {state === "asks" && !closed && (
            <div className="flex flex-col items-start gap-2">
              {comment.choices?.map((choice) => (
                <Button
                  key={choice}
                  variant="outline"
                  {...pressed(`choice:${choice}`, choice, "Sending…", (act) => say.reply(id, act, choice))}
                  className={CHOICE_CLASS}
                />
              ))}
            </div>
          )}
          {canAct && (
            <div className="flex flex-wrap gap-2">
              {canUndo && (
                <Button variant="outline" {...pressed("undo", "Undo", "Undoing…", (act) => say.undo(id, act))} className={ACTION_CLASS} />
              )}
              {state === "failed" && !closed && (
                <>
                  <Button
                    variant="outline"
                    {...pressed("try", "Try again", "Trying…", (act) => say.handTo(id, act, reader))}
                    className={ACTION_CLASS}
                  />
                  {reader === "sazed" && (
                    <Button
                      variant="outline"
                      {...pressed("keep", "Keep for Claude", "Sending…", (act) => say.handTo(id, act, "claude"))}
                      className={ACTION_CLASS}
                    />
                  )}
                </>
              )}
              {state === "kept" && reader === "claude" && !closed && (
                <Button
                  variant="outline"
                  {...pressed("ask", "Ask Sazed now", "Sending…", (act) => say.handTo(id, act, "sazed"))}
                  className={ACTION_CLASS}
                />
              )}
              {state === "asks" && !closed && (
                <Button variant="ghost" disabled={!!running} onClick={() => onAnswer(comment)} className={cn(ACTION_CLASS, "-ml-2.5")}>
                  Answer in words
                </Button>
              )}
              <Button
                variant="ghost"
                {...(closed
                  ? pressed("open", "Open again", "Opening…", (act) => say.reopen(id, act))
                  : pressed("close", "Close", "Closing…", (act) => say.close(id, act)))}
                className={cn(ACTION_CLASS, "ml-auto")}
              />
            </div>
          )}
          {say.refused?.id === id && (
            <p role="alert" className="text-meta text-err [overflow-wrap:anywhere]">
              {say.refused.text}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

interface SaidListProps extends Omit<SaidProps, "comment" | "where"> {
  title: string;
  comments: Comment[];
}

export function SaidList({ title, comments, ...rest }: SaidListProps) {
  const [all, setAll] = useState(false);
  const shown = all ? comments : comments.filter((c, i) => i < SHOWN || c.state === "asks");
  if (!comments.length) return null;
  return (
    <Section title={comments.length > 1 ? `${title} · ${comments.length}` : title}>
      <Rows>
        {shown.map((c) => (
          <Said key={c.id} comment={c} {...rest} />
        ))}
      </Rows>
      {shown.length < comments.length && (
        <Button variant="ghost" onClick={() => setAll(true)} className="h-11 self-start px-0 text-meta font-normal desk:h-8">
          {comments.length - shown.length} more
        </Button>
      )}
    </Section>
  );
}

export function ClosedFold({ comments, places = false, ...rest }: Omit<SaidListProps, "title"> & { places?: boolean }) {
  if (!comments.length) return null;
  return (
    <Fold title={`Closed comments · ${comments.length}`}>
      <Rows>
        {comments.map((c) => (
          <Said key={c.id} comment={c} where={places ? (nameNow(rest.data, c.on) ?? c.on.name) : undefined} {...rest} />
        ))}
      </Rows>
    </Fold>
  );
}
