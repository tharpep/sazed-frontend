import { Chips } from "@/features/display/parts";
import { cn } from "@/lib/utils";
import { CHIPS, LINES, NOW } from "./living/data";
import {
  Clock,
  DisplayMock,
  NightFace,
  NightUnread,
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

function Thread({ state, big }: { state: DState; big: boolean }) {
  const pushedLeads = state === "resting" || state === "first";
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
        small={!pushedLeads}
        dim={!pushedLeads}
        big={big}
      >
        {LINES.pushed}
      </Turn>
      {state === "listening" && <Turn who="You" live big={big}>{LINES.choiceAskPartial}</Turn>}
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

function Band({ orient }: { orient: Orient }) {
  const portrait = orient === "portrait";
  return (
    <div className="flex flex-col gap-3">
      <div className={cn("flex gap-4", portrait ? "items-end" : "flex-col gap-2")}>
        <Clock text={NOW.clock} px={portrait ? 72 : 104} />
        <div className="text-ink-2" style={portrait ? T.label : T.row}>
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
        <Thread state={state} big={false} />
        <TalkBar state={state} />
      </div>
    );
  }
  return (
    <div className={cn("grid h-full grid-cols-[19rem_minmax(0,1fr)] gap-10 py-6", SIDE)}>
      <div className="flex min-h-0 flex-col justify-between">
        <Band orient={orient} />
        <TalkBar state={state} />
      </div>
      <Thread state={state} big />
    </div>
  );
}

export default function Mock() {
  return (
    <DisplayMock
      title="Display 2: Thread on the wall"
      about="The last few turns of the one conversation are the resting screen, in large type, with what Sazed said while you were out under its own marker. Sideways: clock, chips and the talk button on the left, the conversation on the right."
      face={(state, orient) => <Face state={state} orient={orient} />}
    />
  );
}
