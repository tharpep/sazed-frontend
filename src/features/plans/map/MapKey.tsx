import { STATUS_WORD, type StopStatus, type ViewStop } from "./model";
import { StationMarker } from "./Station";

function keyStop(status: StopStatus, byHand = false, current = false): ViewStop {
  return {
    id: `key-${status}`,
    lane: "",
    title: STATUS_WORD[status],
    resolved: { status, progress: { done: 1, total: 2 }, by_hand: byHand, cards: [] },
    view: { current, going: 0, broken: [] },
  };
}

const KEY: StopStatus[] = ["done", "in_flight", "needs_me", "blocked", "next", "planned", "dropped"];

const MARKER = "size-4 [&_svg]:size-2.5";

export function MapKey() {
  return (
    <ul aria-label="Key" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-muted-foreground">
      {KEY.map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5">
          <StationMarker stop={keyStop(s)} className={MARKER} />
          {STATUS_WORD[s]}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <StationMarker stop={keyStop("done", true)} className={MARKER} />
        Dashed: set by hand
      </li>
      <li className="inline-flex items-center gap-1.5">
        <StationMarker stop={keyStop("next", false, true)} className="size-4" />
        Ringed: now
      </li>
    </ul>
  );
}
