import type { ProjectMap } from "@/api/projectMap";
import { Button } from "@/components/ui/button";
import { Rows, Section } from "@/features/projects/map/panel/rows";
import type { Target } from "@/features/projects/map/usePanelTrail";
import { cn } from "@/lib/utils";

import { calledThen, nameNow, stateWords, type Comment } from "./comments";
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
  const { on, state } = comment;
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

export function AllSaid({ say, data, onGo, onAnswer }: AllSaidProps) {
  const open = say.comments.filter((c) => !c.closed);
  const whole = open.filter((c) => c.on.kind === "project");
  const placed = open.filter((c) => c.on.kind !== "project" && nameNow(data, c.on) !== null);
  const gone = open.filter((c) => nameNow(data, c.on) === null);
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
  return (
    <>
      {open.length === 0 && <p className="text-body text-ink-2">Nothing open. Say something about the whole project here, or open a box and say it there.</p>}
      {rows("Waits for your answer", asks)}
      <SaidList title={`About ${data.title}`} comments={whole} {...parts} />
      {rows("On the map", others)}
      {gone.length > 0 && (
        <Section title={`On a box that is gone · ${gone.length}`}>
          <Rows>
            {gone.map((c) => (
              <Said key={c.id} comment={c} where={`was on: ${c.on.name}`} {...parts} />
            ))}
          </Rows>
        </Section>
      )}
      <ClosedFold comments={say.comments.filter((c) => c.closed)} places {...parts} />
    </>
  );
}
