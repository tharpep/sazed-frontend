import { Keyboard, Loader2, Mic, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Chips } from "@/features/display/parts";
import { cn } from "@/lib/utils";
import { CHIPS, LINES, NOW } from "./living/data";
import {
  Clock,
  DisplayMock,
  NightFace,
  NightUnread,
  OutDivider,
  T,
  ThreadColumn,
  Turn,
  Wave,
  type DState,
  type Orient,
} from "./living/display";

function Thread({ state }: { state: DState }) {
  return (
    <ThreadColumn>
      <Turn who="You, 7:52 AM" small dim>{LINES.dayAsk}</Turn>
      <Turn who="Sazed" small dim>{LINES.dayAnswer}</Turn>
      <Turn who="You, 8:03 AM" small dim>{LINES.noteAsk}</Turn>
      <Turn who="Sazed" small dim>{LINES.noteAnswer}</Turn>
      <OutDivider />
      <Turn
        who={
          state === "first" ? (
            <span className="inline-flex items-center gap-2 text-warn">
              <Wave tone="warn" /> Sazed, saying this now
            </span>
          ) : (
            "Sazed, 11:40 AM"
          )
        }
        small={state !== "resting" && state !== "first"}
        dim={state !== "resting" && state !== "first"}
      >
        {LINES.pushed}
      </Turn>
      {state === "listening" && <Turn who="You" live>{LINES.choiceAskPartial}</Turn>}
      {(state === "thinking" || state === "speaking") && <Turn who="You" small>{LINES.choiceAsk}</Turn>}
      {state === "thinking" && (
        <div className="flex items-center gap-2 text-muted" style={T.label}>
          <Wave />
          {LINES.thinking}
        </div>
      )}
      {state === "speaking" && <Turn who="Sazed" live>{LINES.choiceAnswerPartial}</Turn>}
    </ThreadColumn>
  );
}

const BAR: Partial<Record<DState, string>> = {
  resting: "Mic on, say Sazed",
  listening: "Listening, tap to stop",
  thinking: "Thinking, tap to stop",
  speaking: "Say stop, or talk",
  first: "Answer out loud",
};

function TalkBar({ state }: { state: DState }) {
  const live = state === "listening" || state === "thinking" || state === "speaking";
  return (
    <div className="flex items-center gap-2.5">
      <Button
        variant="outline"
        className={cn(
          "h-14 min-w-0 flex-1 gap-2.5 rounded-full bg-black px-5 text-title font-normal text-ink-2",
          live && "border-primary text-ink",
          state === "first" && "border-warn text-ink"
        )}
      >
        {state === "speaking" ? (
          <Square className="size-5 fill-current text-primary" />
        ) : state === "thinking" ? (
          <Loader2 className="size-6 animate-spin text-primary" />
        ) : (
          <Mic className={cn("size-6", state === "first" ? "text-warn" : "text-primary", state === "listening" && "animate-pulse")} />
        )}
        <span className="truncate">{BAR[state]}</span>
      </Button>
      {state === "first" ? (
        <Button variant="outline" className="h-14 rounded-full bg-black px-5 text-title font-normal">
          Later
        </Button>
      ) : (
        <Button variant="outline" aria-label="Type instead" className="size-14 rounded-full bg-black">
          <Keyboard className="size-5" />
        </Button>
      )}
    </div>
  );
}

function Band({ orient }: { orient: Orient }) {
  const portrait = orient === "portrait";
  return (
    <div className="flex flex-col gap-3">
      <div className={cn("flex gap-4", portrait ? "items-end" : "flex-col gap-2")}>
        <Clock text={NOW.clock} px={portrait ? 72 : 96} />
        <div className="text-ink-2" style={T.label}>
          {NOW.date}
          <br />
          {NOW.weather}
        </div>
      </div>
      <Chips chips={CHIPS} small />
    </div>
  );
}

function Face({ state, orient }: { state: DState; orient: Orient }) {
  if (state === "night") {
    return (
      <NightFace orient={orient}>
        <NightUnread />
      </NightFace>
    );
  }
  if (orient === "portrait") {
    return (
      <div className="flex h-full flex-col gap-5 px-6 pb-5 pt-5">
        <Band orient={orient} />
        <Thread state={state} />
        <TalkBar state={state} />
      </div>
    );
  }
  return (
    <div className="grid h-full grid-cols-[19rem_minmax(0,1fr)] gap-7 px-7 py-5">
      <div className="flex min-h-0 flex-col justify-between">
        <Band orient={orient} />
        <TalkBar state={state} />
      </div>
      <Thread state={state} />
    </div>
  );
}

export default function Mock() {
  return (
    <DisplayMock
      title="Display 2: Thread on the wall"
      about="The last few turns of the one conversation are the resting screen, in large type, with what Sazed said while you were out under its own marker. The clock and chips stay in a band at the top."
      face={(state, orient) => <Face state={state} orient={orient} />}
    />
  );
}
