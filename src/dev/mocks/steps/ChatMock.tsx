import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { useSearchParams } from "react-router-dom";

import { HubFrame } from "@/components/shell/HubFrame";
import { Button } from "@/components/ui/button";

import { cn } from "@/lib/utils";
import { useNavStore } from "@/store/navStore";

import { CHAT_PLAY, SETS, turnsFor, type DataSet, type Turn } from "./data";
import { fromChat, PLACE_WORD, plural, type Step } from "./model";
import { TrailLine, TrailMap } from "./Trail";

const NAMES_SHOWN = 3;
const PLAY_EVERY_MS = 1100;

function lookedIn(steps: Step[]): string {
  const names = [...new Set(steps.map((s) => PLACE_WORD[s.place].toLowerCase()))];
  const shown = names.slice(0, NAMES_SHOWN);
  const more = names.length - shown.length;
  if (more > 0) return `Used ${shown.join(", ")} and ${more} more`;
  return `Used ${shown.length > 1 ? `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}` : shown[0]}`;
}

function ChatSteps({ turn }: { turn: Turn }) {
  const [open, setOpen] = useState(false);
  const { steps } = turn;
  if (steps.length === 0) return null;
  const now = steps.find((s) => s.mark === "now");
  const failed = steps.filter((s) => s.mark === "failed");
  const run = { steps, state: now ? ("working" as const) : ("done" as const) };
  const facts = [steps.length > 1 && plural(steps.length, "step"), turn.seconds !== null && `${turn.seconds}s`].filter(Boolean).join(" · ");
  return (
    <div className="my-1.5 flex max-w-xl flex-col gap-2">
      <Button
        variant="ghost"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="-mx-2 h-auto min-h-11 w-fit max-w-full shrink flex-wrap justify-start gap-x-2.5 gap-y-1 px-2 py-1 text-left text-meta font-normal whitespace-normal desk:min-h-7"
      >
        <TrailLine run={run} />
        <span className={cn("min-w-0", now && "text-primary")}>
          {now ? now.words : lookedIn(steps)}
          {facts && !now && <span className="ml-2 text-caption text-muted-foreground tabular-nums">{facts}</span>}
          <ChevronRight aria-hidden="true" className={cn("mb-0.5 ml-1.5 inline size-3.5 text-muted-foreground transition-transform", open && "rotate-90")} />
        </span>
      </Button>
      {failed.length > 0 && !open && <p className="text-meta text-err">{failed.length > 1 ? `${failed.length} steps didn't work` : `${PLACE_WORD[failed[0].place]} didn't work. ${failed[0].note ?? ""}`}</p>}
      {open && <TrailMap run={run} />}
    </div>
  );
}

function Stage({ set, play }: { set: DataSet; play: boolean }) {
  const [turns, setTurns] = useState(() => turnsFor(set));
  useEffect(() => {
    if (!play) return;
    const whole = turnsFor("real")[0];
    const frames: Turn[] = CHAT_PLAY.map((_, i) => ({
      ...whole,
      answer: null,
      seconds: null,
      steps: fromChat(CHAT_PLAY.slice(0, i + 1).map((t, j) => (j === i ? { ...t, status: "pending" as const, done: false } : t))),
    }));
    let at = 0;
    setTurns([{ ...whole, answer: null, seconds: null, steps: [] }]);
    const timer = setInterval(() => {
      setTurns([frames[at] ?? whole]);
      if (at++ >= frames.length) clearInterval(timer);
    }, PLAY_EVERY_MS);
    return () => clearInterval(timer);
  }, [play]);
  return (
    <HubFrame>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-5">
          {turns.map((turn) => (
            <div key={turn.ask} className="flex flex-col gap-4">
              <div className="ml-auto max-w-full text-right">
                <div className="mb-1 text-caption font-medium text-muted-foreground">You</div>
                <p className="text-body text-ink">{turn.ask}</p>
              </div>
              <div className="max-w-full">
                <div className="mb-1 text-caption font-medium text-muted-foreground">Sazed</div>
                <ChatSteps turn={turn} />
                {turn.answer && (
                  <div className="text-body text-ink">
                    <ReactMarkdown>{turn.answer}</ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </HubFrame>
  );
}

export function ChatMock() {
  const [search] = useSearchParams();
  const set = SETS.find((s) => s === search.get("data")) ?? "real";
  const play = search.has("play");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    useNavStore.setState({ hub: "chat", open: {}, read: {}, sheet: {}, panel: null });
    setReady(true);
  }, []);
  return ready ? <Stage key={`${set}:${play}`} set={set} play={play} /> : null;
}
