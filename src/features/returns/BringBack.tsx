import { useState } from "react";

import type { Day } from "@/api/returns";
import { Button } from "@/components/ui/button";

import { longDay } from "./returns";
import { WhenPicker } from "./WhenPicker";

const TAP = "h-11 desk:h-8";

interface BringBackProps {
  on: Day | null;
  today: Day;
  busy: boolean;
  problem: string | null;
  onPick: (on: Day) => void;
  onClear: () => void;
}

export function BringBack({ on, today, busy, problem, onPick, onClear }: BringBackProps) {
  const [changing, setChanging] = useState(false);
  const picking = on === null || changing;
  return (
    <section aria-label="Bring this back" className="flex flex-col gap-2">
      <p className="text-body text-ink-2">
        {on === null ? (
          "Bring this back on Home."
        ) : (
          <>
            {on > today ? "Comes back on Home" : "On Home since"} <strong className="font-semibold text-ink">{longDay(on, today)}</strong>.
          </>
        )}
      </p>
      {picking ? (
        <WhenPicker
          today={today}
          disabled={busy}
          onCancel={changing ? () => setChanging(false) : undefined}
          onPick={(day) => {
            setChanging(false);
            onPick(day);
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className={TAP} disabled={busy} onClick={() => setChanging(true)}>
            Change
          </Button>
          <Button variant="outline" className={TAP} disabled={busy} onClick={onClear}>
            {on > today ? "Don't bring it back" : "Done"}
          </Button>
        </div>
      )}
      {problem && (
        <p role="alert" className="text-meta text-warn">
          {problem}
        </p>
      )}
    </section>
  );
}
