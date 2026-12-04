import { ChevronLeft, ChevronUp } from "lucide-react";

import { Card, Row } from "@/features/display/parts";
import { cn } from "@/lib/utils";
import { LINES, NEXT_UP, NIGHT, NOW } from "./living/data";
import {
  Clock,
  DisplayMock,
  OutDivider,
  SIDE,
  T,
  TalkBar,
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

function statusTone(state: DState) {
  if (state === "first") return "text-warn";
  return state === "resting" || state === "today" ? "text-muted" : "text-primary";
}

function Thread({ state, big }: { state: DState; big: boolean }) {
  const pushedLeads = state === "resting" || state === "first";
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
        small={!pushedLeads}
        dim={!pushedLeads}
        big={big}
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
          <Turn who="You" live big={big}>Fine, look first</Turn>
        </>
      )}
      {(state === "thinking" || state === "speaking") && <Turn who="You" small>{LINES.choiceAsk}</Turn>}
      {state === "thinking" && (
        <div className="flex items-center gap-2 text-muted" style={T.label}>
          <Wave />
          {LINES.thinking}
        </div>
      )}
      {state === "speaking" && <Turn who="Sazed" live big={big}>{LINES.choiceAnswerPartial}</Turn>}
    </ThreadColumn>
  );
}

function TodayCard() {
  return (
    <Card title="Today and next" className="min-h-0 flex-1">
      {NEXT_UP.map((item) => (
        <Row key={item.key} item={item} />
      ))}
    </Card>
  );
}

function Portrait({ state }: { state: DState }) {
  const header = (
    <div className="flex flex-none flex-col gap-1">
      <div className="flex items-baseline gap-3">
        <Clock text={NOW.clock} px={48} />
        <span className="text-ink-2" style={T.label}>
          {NOW.date}
        </span>
      </div>
      <span className={statusTone(state)} style={T.label}>
        {STATUS[state]}
      </span>
    </div>
  );
  if (state === "today") {
    return (
      <div className="flex h-full flex-col gap-4 px-6 pb-6 pt-5">
        {header}
        <p className="text-ink-2" style={T.row}>
          <span className="text-warn">Sazed, 11:40 AM:</span> a balance test broke. Want me to queue the fix?
        </p>
        <TodayCard />
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col gap-4 px-6 pb-4 pt-5">
      {header}
      <Thread state={state} big={false} />
      <div className="flex flex-none flex-col items-center gap-1 text-muted" style={T.label}>
        <ChevronUp className="size-5" aria-hidden="true" />
        Swipe up for today: dentist at 2:00, bill due Friday
      </div>
    </div>
  );
}

function Landscape({ state }: { state: DState }) {
  return (
    <div className={cn("grid h-full grid-cols-[19rem_minmax(0,1fr)] gap-10 py-6", SIDE)}>
      <div className="flex min-h-0 flex-col">
        <Clock text={NOW.clock} px={104} />
        <div className="mt-2 text-ink-2" style={T.row}>
          {NOW.date}
        </div>
        <div className={cn("mt-3 flex items-center gap-2", statusTone(state))} style={T.row}>
          {(state === "first" || state === "speaking") && <Wave tone={state === "first" ? "warn" : "primary"} />}
          {STATUS[state]}
        </div>
        <div className="mt-auto flex flex-col gap-3">
          <TalkBar state={state} palette="console" />
          {state !== "today" && (
            <div className="flex items-center gap-1 text-muted" style={T.label}>
              <ChevronLeft className="size-4" aria-hidden="true" />
              Swipe left for today: dentist at 2:00
            </div>
          )}
        </div>
      </div>
      {state === "today" ? <TodayCard /> : <Thread state={state} big />}
    </div>
  );
}

/** Night: the console's dark palette dimmed, whatever the theme, so a light console never lights the room. */
function Night({ orient }: { orient: Orient }) {
  return (
    <div className="dark flex h-full flex-col items-start justify-center bg-sidebar px-[12%] text-muted">
      <Clock text={NIGHT.clock} px={orient === "portrait" ? 120 : 150} className="opacity-70" />
      <div className="mt-4" style={T.row}>
        {NIGHT.line}
      </div>
      <div className="mt-3 flex items-center gap-2" style={T.label}>
        <i className="size-2 rounded-full bg-warn/60" aria-hidden="true" />1 new from Sazed
      </div>
    </div>
  );
}

function Face({ state, orient }: { state: DState; orient: Orient }) {
  if (state === "night") return <Night orient={orient} />;
  return (
    <>
      {state !== "today" && <EdgeGlow state={state} />}
      {orient === "portrait" ? <Portrait state={state} /> : <Landscape state={state} />}
    </>
  );
}

export default function Mock() {
  return (
    <DisplayMock
      title="Display 4: Hybrid"
      about="Sideways: clock, status and the talk button on the left, the conversation on the right. A glow around the screen edge shows listening, thinking and speaking, and pulses warm when Sazed has something to say. A cut-off answer stays as text. Today's calendar is one swipe away."
      extraStates={["today"]}
      palette="console"
      face={(state, orient) => <Face state={state} orient={orient} />}
    />
  );
}
