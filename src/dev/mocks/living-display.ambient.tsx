import { Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, Chips, Row } from "@/features/display/parts";
import { cn } from "@/lib/utils";
import { CHIPS, LINES, NEXT_UP, NOW } from "./living/data";
import { Clock, DisplayMock, NightFace, SIDE, T, Turn, Wave, type DState, type Orient } from "./living/display";
import { PresenceLight } from "./living/glow";

function FromSazed({ state }: { state: DState }) {
  return (
    <section
      aria-label="From Sazed"
      className={cn("flex-none rounded-[14px] border bg-surface px-5 py-4", state === "first" ? "border-warn" : "border-line")}
    >
      <div className="flex items-center gap-2 text-muted" style={T.label}>
        {state === "first" && <Wave tone="warn" />}
        From Sazed, 11:40 AM
        <span className="ml-auto">Clears tonight</span>
      </div>
      <p className="mt-1 text-ink" style={T.row}>
        {LINES.pushed}
      </p>
      <div className="mt-3 flex gap-2">
        <Button size="lg" className="h-11 rounded-full px-4 text-title">Queue it</Button>
        <Button size="lg" variant="outline" className="h-11 rounded-full px-4 text-title">Later</Button>
      </div>
    </section>
  );
}

const SHEET_WORD: Partial<Record<DState, string>> = {
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  first: "Sazed is saying this",
};

function TalkSheet({ state, orient }: { state: DState; orient: Orient }) {
  const portrait = orient === "portrait";
  return (
    <div
      className={cn(
        "absolute inset-x-0 bottom-0 z-20 flex flex-col gap-4 rounded-t-[22px] border-t border-line bg-surface px-6 pb-6 pt-3",
        portrait ? "h-[52%]" : "left-[44%] h-[92%] pr-12"
      )}
    >
      <i className="mx-auto h-1 w-10 flex-none rounded-full bg-line" aria-hidden="true" />
      <div className="flex items-center gap-3">
        <PresenceLight state={state} size={56} />
        <span className={cn(state === "first" ? "text-warn" : "text-ink-2")} style={T.row}>
          {SHEET_WORD[state]}
        </span>
        <Button variant="outline" aria-label="Stop" className="ml-auto size-12 rounded-full">
          <Square className="size-4 fill-current" />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-hidden">
        {state === "listening" && <Turn who="You" live>{LINES.choiceAskPartial}</Turn>}
        {(state === "thinking" || state === "speaking") && <Turn who="You" small dim>{LINES.choiceAsk}</Turn>}
        {state === "thinking" && (
          <div className="flex items-center gap-2 text-muted" style={T.label}>
            <Wave />
            {LINES.thinking}
          </div>
        )}
        {state === "speaking" && <Turn who="Sazed" live big={!portrait}>{LINES.choiceAnswerPartial}</Turn>}
        {state === "first" && (
          <>
            <Turn who="Sazed" live big={!portrait}>{LINES.pushed}</Turn>
            <div className="flex gap-2">
              <Button size="lg" className="h-12 rounded-full px-5 text-title">Queue it</Button>
              <Button size="lg" variant="outline" className="h-12 rounded-full px-5 text-title">Later</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Today({ orient }: { orient: Orient }) {
  const portrait = orient === "portrait";
  return (
    <div className={cn("flex flex-col gap-3", portrait ? "" : "pt-3")}>
      <Clock text={NOW.clock} px={portrait ? 132 : 120} />
      <div className="text-ink-2" style={T.row}>
        {NOW.date}, {NOW.weather}
      </div>
      <Chips chips={CHIPS} small={!portrait} />
    </div>
  );
}

function Face({ state, orient }: { state: DState; orient: Orient }) {
  if (state === "night") {
    return (
      <NightFace orient={orient}>
        <div className="mt-3 text-[oklch(0.55_0.16_27)]" style={T.label}>
          From Sazed: a balance test broke. It can wait until morning.
        </div>
      </NightFace>
    );
  }
  const talking = state !== "resting";
  const cards = (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <FromSazed state={state} />
      <Card title="Next up" className="min-h-0 flex-1">
        {NEXT_UP.slice(1).map((item) => (
          <Row key={item.key} item={item} />
        ))}
      </Card>
    </div>
  );
  return (
    <>
      <div className={cn("h-full transition-opacity", talking && "opacity-35")}>
        {orient === "portrait" ? (
          <div className="flex h-full flex-col gap-5 px-6 pb-6 pt-5">
            <Today orient={orient} />
            {cards}
          </div>
        ) : (
          <div className={cn("grid h-full grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-8 py-5", SIDE)}>
            <Today orient={orient} />
            {cards}
          </div>
        )}
      </div>
      {talking && <TalkSheet state={state} orient={orient} />}
    </>
  );
}

export default function Mock() {
  return (
    <DisplayMock
      title="Display 3: Ambient cards and a voice sheet"
      about="Today's clock and cards stay. A From Sazed card holds what Sazed started and clears at the end of the day. Talking raises a sheet from the bottom with the light and captions, instead of taking over the screen."
      face={(state, orient) => <Face state={state} orient={orient} />}
    />
  );
}
