import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LINES, NOW } from "./living/data";
import { Clock, DisplayMock, NightFace, NightUnread, SIDE, T, Turn, Wave, type DState, type Orient } from "./living/display";
import { PresenceLight } from "./living/glow";

const STATE_WORD: Partial<Record<DState, string>> = {
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
  first: "Sazed has something for you",
};

function Captions({ state, big }: { state: DState; big: boolean }) {
  switch (state) {
    case "listening":
      return <Turn who="You" live big={big}>{LINES.choiceAskPartial}</Turn>;
    case "thinking":
      return (
        <div className="flex flex-col gap-4">
          <Turn who="You" small dim>{LINES.choiceAsk}</Turn>
          <div className="flex items-center gap-2 text-muted" style={T.label}>
            <Wave />
            {LINES.thinking}
          </div>
        </div>
      );
    case "speaking":
      return (
        <div className="flex flex-col gap-4">
          <Turn who="You" small dim>{LINES.choiceAsk}</Turn>
          <Turn who="Sazed" live big={big}>{LINES.choiceAnswerPartial}</Turn>
          <p className="text-muted" style={T.label}>Say stop, or just talk</p>
        </div>
      );
    case "first":
      return (
        <div className="flex flex-col gap-4">
          <Turn who="Sazed, just now" big={big}>{LINES.pushed}</Turn>
          <div className="flex gap-2">
            <Button size="lg" className="h-12 rounded-full px-5 text-title">Queue it</Button>
            <Button size="lg" variant="outline" className="h-12 rounded-full px-5 text-title">Later</Button>
          </div>
        </div>
      );
    default:
      return (
        <div className="flex flex-col gap-3">
          <Turn who="Sazed, 8:03 AM" small dim>{LINES.noteAnswer}</Turn>
          <p className="text-muted" style={T.label}>Mic on. Say Sazed, or tap the light.</p>
        </div>
      );
  }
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
  const corner = (
    <div className="flex items-baseline gap-3 text-ink-2">
      <Clock text={NOW.clock} px={portrait ? 40 : 44} />
      <span style={T.label}>{NOW.date}</span>
    </div>
  );
  const light = (
    <div className="flex flex-col items-center gap-2">
      <PresenceLight state={state} size={230} />
      <p className={cn("h-5", state === "first" ? "text-warn" : "text-ink-2")} style={T.label}>
        {STATE_WORD[state]}
      </p>
    </div>
  );
  if (portrait) {
    return (
      <div className="flex h-full flex-col px-6 pb-6 pt-5">
        {corner}
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-6">
          {light}
          <Captions state={state} big={false} />
        </div>
        <p className="text-center text-muted" style={T.label}>Swipe left for today</p>
      </div>
    );
  }
  return (
    <div className={cn("flex h-full flex-col pb-5 pt-5", SIDE)}>
      {corner}
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-center gap-6">
        {light}
        <Captions state={state} big />
      </div>
      <p className="text-right text-muted" style={T.label}>Swipe left for today</p>
    </div>
  );
}

export default function Mock() {
  return (
    <DisplayMock
      title="Display 1: Presence light"
      about="Sazed is a light that changes for listening, thinking and speaking, with captions of both sides under it. Sideways: the light on the left, captions on the right, the clock in the corner. Today's cards sit one swipe away."
      face={(state, orient) => <Face state={state} orient={orient} />}
    />
  );
}
