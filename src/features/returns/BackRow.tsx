import { useEffect, useState } from "react";
import { CornerUpLeft } from "lucide-react";

import type { Day } from "@/api/returns";
import { ListRow } from "@/components/system";
import { Button } from "@/components/ui/button";

import { backToday, whyText } from "./returns";
import type { ReturnsState } from "./useReturns";

const TAP = "h-11 desk:h-8";
const NEW_ITEM_MS = 1200;

interface BackRowProps {
  state: ReturnsState;
  today: Day;
  onOpen: () => void;
}

export function BackRow({ state, today, onOpen }: BackRowProps) {
  const [shownOne, setShownOne] = useState(false);
  const back = state.returns ? backToday(state.returns, today) : [];
  const settled = useSettled(back[0]?.key);
  const icon = <CornerUpLeft aria-hidden="true" className="text-muted-foreground" />;
  if (state.returns === null) {
    if (!state.failed) return null;
    return (
      <ListRow
        wrap
        leading={icon}
        title="Couldn't load what comes back today"
        action={
          <Button variant="outline" className={TAP} onClick={() => void state.load()}>
            Try again
          </Button>
        }
      />
    );
  }
  if (back.length === 0) {
    return shownOne ? <ListRow leading={icon} title={<span className="font-normal text-ink-2">Nothing else is back today</span>} /> : null;
  }
  if (!shownOne) setShownOne(true);
  const [first, ...more] = back;
  return (
    <ListRow
      wrap
      leading={icon}
      title={<span className="line-clamp-2">{first.title}</span>}
      description={`${whyText(first, today)}${more.length ? ` · ${more.length} more` : ""}`}
      onClick={onOpen}
      action={
        <Button variant="outline" className={TAP} disabled={state.busy || !settled} aria-label={`Done: ${first.title}`} onClick={() => void state.done(first)}>
          Done
        </Button>
      }
    />
  );
}

function useSettled(key: string | undefined): boolean {
  const [first] = useState(key);
  const [settledOn, setSettledOn] = useState(key);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettledOn(key), NEW_ITEM_MS);
    return () => window.clearTimeout(timer);
  }, [key]);
  return settledOn === key || first === undefined;
}

export function BackSaid({ state }: { state: ReturnsState }) {
  if (state.problem) {
    return (
      <p role="alert" className="flex min-h-11 items-center pl-3 text-meta text-warn md:pl-4">
        {state.problem.text}
      </p>
    );
  }
  const last = state.acted[state.acted.length - 1];
  if (!last) return null;
  return (
    <div className="flex min-h-11 items-center gap-2 pl-3 md:pl-4">
      <span className="line-clamp-2 min-w-0 flex-1 text-meta text-ink-2">{last.text}</span>
      <Button variant="outline" className={TAP} disabled={state.busy} onClick={() => void state.undo(last.key)}>
        Undo
      </Button>
    </div>
  );
}
