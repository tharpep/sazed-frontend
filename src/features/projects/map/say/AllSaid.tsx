import type { Comment } from "@/api/comments";
import type { ProjectMap } from "@/api/projectMap";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { Rows, Section } from "../panel/rows";
import type { Target } from "../usePanelTrail";
import { calledThen, nameNow, nowAt, stateWords } from "./comments";
import { ClosedFold, Said, SaidList } from "./Said";
import { SpeechMark } from "./SpeechMark";
import type { Say } from "./useSay";

interface AllSaidProps {
  say: Say;
  data: ProjectMap;
  onGo: (target: Target) => void;
  onAnswer: (comment: Comment) => void;
}

function PlaceRow({ data, comment, onGo }: { data: ProjectMap; comment: Comment; onGo: (target: Target) => void }) {
  const { state } = comment;
  const on = nowAt(data, comment.on);
  const then = calledThen(data, comment);
  return (
    <li>
      <Button
        variant="ghost"
        onClick={() => on.kind !== "project" && onGo({ kind: on.kind, id: on.id })}
        className="grid h-auto min-h-11 w-full shrink grid-cols-[22px_minmax(0,1fr)] items-start gap-[9px] px-0 py-2 text-left font-normal whitespace-normal text-ink"
      >
        <span className="grid h-5 place-items-center">
          <SpeechMark waits={state === "asks"} />
        </span>
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <span className="block font-medium">
            {nameNow(data, on)}
            {then && <span className="font-normal text-muted-foreground">, was {then}</span>}
          </span>
          <span className="line-clamp-2 text-meta text-ink-2">{comment.text}</span>
          <span className={cn("block text-caption", state === "asks" ? "text-warn" : state === "failed" ? "text-err" : "text-muted-foreground")}>
            {stateWords(comment)}
          </span>
        </span>
      </Button>
    </li>
  );
}

const asksFirst = (list: Comment[]) => [...list].sort((a, b) => Number(b.state === "asks") - Number(a.state === "asks"));

export function AllSaid({ say, data, onGo, onAnswer }: AllSaidProps) {
  const open = say.comments.filter((c) => !c.closed);
  const whole = asksFirst(open.filter((c) => c.on.kind === "project"));
  const placed = open.filter((c) => c.on.kind !== "project" && nameNow(data, c.on) !== null);
  const gone = asksFirst(open.filter((c) => nameNow(data, c.on) === null));
  const [asks, others] = [placed.filter((c) => c.state === "asks"), placed.filter((c) => c.state !== "asks")];
  const parts = { say, data, onAnswer };
  const rows = (title: string, list: Comment[]) =>
    list.length > 0 && (
      <Section title={`${title} · ${list.length}`}>
        <Rows>
          {list.map((c) => (
            <PlaceRow key={c.id} data={data} comment={c} onGo={onGo} />
          ))}
        </Rows>
      </Section>
    );
  const goneList = gone.length > 0 && (
    <Section title={`On a box that is gone · ${gone.length}`}>
      <Rows>
        {gone.map((c) => (
          <Said key={c.id} comment={c} where={`was on: ${c.on.name}`} {...parts} />
        ))}
      </Rows>
    </Section>
  );
  const goneAsks = gone[0]?.state === "asks";
  return (
    <>
      {!say.loaded && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-body text-err">Couldn't load the comments.</p>
          <Button variant="outline" onClick={say.load} className="h-11 desk:h-8">
            Try again
          </Button>
        </div>
      )}
      {say.loaded && open.length === 0 && (
        <p className="text-body text-ink-2">Nothing open. Say something about the whole project here, or open a box and say it there.</p>
      )}
      {rows("Waits for your answer", asks)}
      {goneAsks && goneList}
      <SaidList title={`About ${data.title}`} comments={whole} {...parts} />
      {rows("On the map", others)}
      {!goneAsks && goneList}
      <ClosedFold comments={say.comments.filter((c) => c.closed)} places {...parts} />
    </>
  );
}
