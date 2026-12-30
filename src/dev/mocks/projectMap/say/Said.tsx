import { useState } from "react";

import type { ProjectMap } from "@/api/projectMap";
import { Button } from "@/components/ui/button";
import { ago } from "@/features/automations/format";
import { Glyph } from "@/features/projects/map/Glyph";
import { CardRows, Fold, Rows, Section } from "@/features/projects/map/panel/rows";
import { cn } from "@/lib/utils";

import { STATE_LOOK, calledThen, nameNow, stateWords, type Change, type Comment } from "./comments";
import type { Say } from "./useSay";

const SHOWN = 3;
const ACTION_CLASS = "h-11 text-meta font-normal desk:h-8";
const CHOICE_CLASS = "h-auto min-h-11 max-w-full shrink justify-start py-1.5 text-left text-meta font-normal whitespace-normal desk:min-h-8";

const TONE_CLASS = { asks: "text-warn", failed: "text-err" } as Record<string, string>;

function changeLine(change: Change): [string, string] | null {
  if (change.kind === "words") return [change.field === "name" ? "Name" : "What it says", `“${change.from}” is now “${change.to}”`];
  if (change.kind === "box") return ["New box", `${change.part.name}: ${change.part.what}`];
  if (change.kind === "placed") return ["Card moved", change.title];
  return null;
}

function backLine(changes: Change[]): string {
  const first = changes[0];
  if (first.kind === "words") return `It says “${first.from}” again.`;
  if (first.kind === "box") return `The box ${first.part.name} is gone again.`;
  if (first.kind === "placed") return `The cards are back on ${first.from}.`;
  return "The card is gone from the board.";
}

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
  const { id, state, changes = [], undone } = comment;
  const then = calledThen(data, comment);
  const press = comment.press ? data.cards.filter((c) => c.id === comment.press) : [];
  const canUndo = changes.length > 0 && !undone && !comment.closed;
  const canClose = state !== "sent" && state !== "reading" && state !== "working";
  return (
    <li data-comment={id} className="flex scroll-my-3 flex-col gap-2 py-3 first:pt-1.5">
      <div>
        <p className="text-body whitespace-pre-line text-ink-2 [overflow-wrap:anywhere]">{comment.text}</p>
        <p className="text-caption text-muted-foreground [overflow-wrap:anywhere]">
          {[where, ago(new Date(comment.at).toISOString()), then && `the box was called ${then} then`].filter(Boolean).join(" · ")}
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
            <p className="text-body">{backLine(changes)}</p>
          ) : (
            <>
              {comment.answer && <p className="text-body whitespace-pre-line [overflow-wrap:anywhere]">{comment.answer}</p>}
              {changes.length > 0 && <Changes data={data} changes={changes} />}
              {press.length > 0 && <CardRows cards={press} />}
            </>
          )}
          {state === "asks" && !comment.closed && (
            <div className="flex flex-col items-start gap-2">
              {comment.choices?.map((choice) => (
                <Button key={choice} variant="outline" onClick={() => say.reply(id, choice)} className={CHOICE_CLASS}>
                  {choice}
                </Button>
              ))}
            </div>
          )}
          {canClose && (
            <div className="flex flex-wrap gap-2">
              {canUndo && (
                <Button variant="outline" onClick={() => say.undo(id)} className={ACTION_CLASS}>
                  Undo
                </Button>
              )}
              {state === "failed" && !comment.closed && (
                <Button variant="outline" onClick={() => say.again(id)} className={ACTION_CLASS}>
                  Try again
                </Button>
              )}
              {state === "asks" && !comment.closed && (
                <Button variant="ghost" onClick={() => onAnswer(comment)} className={cn(ACTION_CLASS, "-ml-2.5")}>
                  Answer in words
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={() => (comment.closed ? say.reopen(id) : say.close(id))}
                className={cn(ACTION_CLASS, "ml-auto")}
              >
                {comment.closed ? "Open again" : "Close"}
              </Button>
            </div>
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
