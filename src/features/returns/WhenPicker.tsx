import { useState } from "react";

import type { Day } from "@/api/returns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { addDays, choices, lower, shortDay } from "./returns";

const PILL = "h-11 rounded-full px-3.5 text-ink-2 desk:h-8";

interface WhenPickerProps {
  today: Day;
  disabled?: boolean;
  onPick: (on: Day) => void;
  onCancel?: () => void;
}

export function WhenPicker({ today, disabled, onPick, onCancel }: WhenPickerProps) {
  const [date, setDate] = useState<string | null>(null);
  const soonest = addDays(today, 1);
  const ready = date !== null && date >= soonest;

  if (date !== null) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          aria-label="Bring it back on"
          min={soonest}
          value={date}
          disabled={disabled}
          onChange={(e) => setDate(e.target.value)}
          className="h-11 w-44 desk:h-8"
        />
        <Button className="h-11 desk:h-8" disabled={disabled || !ready} onClick={() => onPick(date)}>
          {ready ? `Bring back ${lower(shortDay(date, today))}` : "Bring back"}
        </Button>
        <Button variant="ghost" className="h-11 desk:h-8" disabled={disabled} onClick={() => setDate(null)}>
          Cancel
        </Button>
        {!ready && <p className="w-full text-meta text-ink-2">Pick tomorrow or later.</p>}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {choices(today).map(({ label, on }) => (
        <Button key={label} variant="outline" className={PILL} disabled={disabled} onClick={() => onPick(on)}>
          {label}
        </Button>
      ))}
      <Button variant="outline" className={PILL} disabled={disabled} onClick={() => setDate("")}>
        Pick a date
      </Button>
      {onCancel && (
        <Button variant="ghost" className="h-11 desk:h-8" disabled={disabled} onClick={onCancel}>
          Cancel
        </Button>
      )}
    </div>
  );
}
