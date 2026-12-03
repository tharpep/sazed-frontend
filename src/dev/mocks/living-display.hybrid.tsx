import { ChevronUp } from "lucide-react";

import { Card, Row } from "@/features/display/parts";
import { cn } from "@/lib/utils";
import { LINES, NEXT_UP, NOW } from "./living/data";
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
import { EdgeGlow } from "./living/glow";

const STATUS: Partial<Record<DState, string>> = {
  resting: "Mic on",
  listening: "Still listening, no need to say Sazed",
  thinking: "Thinking",
  speaking: "Speaking",
  first: "Sazed has something for you",
  today: "Mic on",
};

function Header({ state }: { state: DState }) {
  return (
    <div className="flex flex-none flex-col gap-1">
      <div className="flex items-baseline gap-3">
        <Clock text={NOW.clock} px={48} />
        <span className="text-ink-2" style={T.label}>
          {NOW.date}
        </span>
      </div>
      <span className={cn(state === "first" ? "text-warn" : state === "resting" || state === "today" ? "text-muted" : "text-primary")} style={T.label}>
        {STATUS[state]}
      </span>
    </div>
  );
}

function Thread({ state }: { state: DState }) {
  return (
    <ThreadColumn>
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
      {state === "listening" && (
        <>
          <Turn who="You" small dim>{LINES.mergeAsk}</Turn>
          <div className="opacity-60">
            <div className="text-muted" style={T.label}>
              Sazed, cut off when you spoke
            </div>
            <p className="text-ink" style={T.row}>
              I can. The test that's failing is the one that guards…
            </p>
          </div>
          <Turn who="You" live>Fine, look first</Turn>
        </>
      )}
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

function TodayPeek() {
  return (
    <div className="flex flex-none flex-col items-center gap-1 text-muted" style={T.label}>
      <ChevronUp className="size-5" aria-hidden="true" />
      Swipe up for today: dentist at 2:00, bill due Friday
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
  const portrait = orient === "portrait";
  if (state === "today") {
    return (
      <div className={cn("flex h-full flex-col gap-4", portrait ? "px-6 pb-6 pt-5" : "px-7 py-4")}>
        <Header state={state} />
        <p className="text-ink-2" style={T.row}>
          <span className="text-warn">Sazed, 11:40 AM:</span> a balance test broke. Want me to queue the fix?
        </p>
        <Card title="Today and next" className="min-h-0 flex-1">
          {NEXT_UP.map((item) => (
            <Row key={item.key} item={item} />
          ))}
        </Card>
      </div>
    );
  }
  return (
    <>
      <EdgeGlow state={state} />
      <div className={cn("flex h-full flex-col gap-4", portrait ? "px-6 pb-4 pt-5" : "px-7 pb-3 pt-4")}>
        <Header state={state} />
        <Thread state={state} />
        <TodayPeek />
      </div>
    </>
  );
}

export default function Mock() {
  return (
    <DisplayMock
      title="Display 4: Hybrid"
      about="The thread is the resting screen. A glow around the screen edge shows listening, thinking and speaking, and pulses warm when Sazed has something to say. A cut-off answer stays as text. Today's calendar is one swipe up."
      extraStates={["today"]}
      face={(state, orient) => <Face state={state} orient={orient} />}
    />
  );
}
