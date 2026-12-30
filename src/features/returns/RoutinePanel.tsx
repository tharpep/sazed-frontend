import { useState, type ReactNode } from "react";

import type { Day, Rhythm, Routine, RoutineDraft, Unit } from "@/api/returns";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Note, Segmented } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { firstNext, longDay, realGap, sameTiming, WEEKDAYS } from "./returns";
import { NEW_ROUTINE, type ReturnsState } from "./useReturns";

const TAP = "h-11 desk:h-8";
const FIELD = "h-11 desk:h-8";

const UNITS = (["days", "weeks", "months"] as const).map((value) => ({ value, label: value }));
const DAYS = WEEKDAYS.map((label, i) => ({ value: String(i), label }));

type From = Rhythm["from"];

export interface Draft {
  title: string;
  from: From;
  every: string;
  unit: Unit;
  weekday: number;
  day: string;
  last: string;
  rev: number;
}

export const NEW_DRAFT: Draft = { title: "", from: "done", every: "3", unit: "months", weekday: 2, day: "1", last: "", rev: 0 };

export function draftOf({ title, rhythm, last_done, rev }: Routine): Draft {
  return {
    ...NEW_DRAFT,
    title,
    rev,
    from: rhythm.from,
    last: last_done ?? "",
    ...(rhythm.from === "done" && { every: String(rhythm.every), unit: rhythm.unit }),
    ...(rhythm.from === "weekday" && { weekday: rhythm.weekday }),
    ...(rhythm.from === "monthday" && { day: String(rhythm.day) }),
  };
}

const within = (text: string, most: number) => {
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= most ? n : null;
};

function rhythmOf(draft: Draft): Rhythm | null {
  if (draft.from === "weekday") return { from: "weekday", weekday: draft.weekday };
  if (draft.from === "monthday") {
    const day = within(draft.day, 31);
    return day ? { from: "monthday", day } : null;
  }
  const every = within(draft.every, 999);
  return every ? { from: "done", every, unit: draft.unit } : null;
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      {htmlFor ? <Label htmlFor={htmlFor}>{label}</Label> : <span className="text-body font-medium text-ink">{label}</span>}
      {children}
    </div>
  );
}

interface PickProps<T extends string> {
  label: string;
  items: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

function Pick<T extends string>({ label, items, value, onChange }: PickProps<T>) {
  return (
    <Select items={items} value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger aria-label={label} className="w-36 data-[size=default]:h-11 desk:data-[size=default]:h-8">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value} className="min-h-11 desk:min-h-0">
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function NextLine({ next, today, fixed }: { next: Day; today: Day; fixed: boolean }) {
  if (next <= today) return <p className="w-full text-meta text-ink-2">{fixed && next < today ? `Still open from ${longDay(next, today)}.` : "Due today."}</p>;
  return (
    <p className="w-full text-meta text-ink-2">
      Next on <strong className="font-semibold text-ink">{longDay(next, today)}</strong>.{fixed && " Home shows it from the day before."}
    </p>
  );
}

interface RoutinePanelProps {
  open: boolean;
  routine: Routine | null;
  stoppedElsewhere: boolean;
  draft: Draft;
  today: Day;
  state: ReturnsState;
  onDraft: (draft: Draft) => void;
  onClose: () => void;
  onStopped: () => void;
  onSaved: () => void;
}

export function RoutinePanel({ open, routine, stoppedElsewhere, draft, today, state, onDraft, onClose, onStopped, onSaved }: RoutinePanelProps) {
  const [tried, setTried] = useState(false);
  if (!open && tried) setTried(false);
  const set = (change: Partial<Draft>) => onDraft({ ...draft, ...change });
  const rhythm = rhythmOf(draft);
  const typedLast = draft.last || null;
  const lastIsLater = typedLast !== null && typedLast > today;
  const lastIsWrong = draft.from === "done" && lastIsLater;
  const last = lastIsLater ? (routine?.last_done ?? null) : typedLast;
  const named = draft.title.trim() !== "";
  const timing = rhythm && { rhythm, last_done: last };
  const next = timing && !lastIsWrong && (routine && sameTiming(timing, routine) ? routine.next : firstNext(timing, today));
  const said = state.problem?.key === (routine?.key ?? NEW_ROUTINE) ? state.problem.text : null;
  const problem = stoppedElsewhere ? "This routine was stopped on another screen." : said;
  const gap = routine && realGap(routine);

  const save = async () => {
    setTried(true);
    if (!rhythm || !named || lastIsWrong) return;
    const body: RoutineDraft = { title: draft.title.trim(), rhythm, last_done: last };
    if (await (routine ? state.edit({ key: routine.key, rev: draft.rev }, body) : state.create(body))) {
      setTried(false);
      onSaved();
    }
  };

  return (
    <DetailPanel
      open={open}
      title={routine ? routine.title : "New routine"}
      onClose={onClose}
      footer={
        <>
          {problem ? (
            <p role="alert" className="w-full text-meta text-warn">
              {problem}
            </p>
          ) : (
            next && <NextLine next={next} today={today} fixed={draft.from !== "done"} />
          )}
          <Button className={TAP} disabled={state.busy || stoppedElsewhere} onClick={() => void save()}>
            {routine ? "Save" : "Add routine"}
          </Button>
          {routine && (
            <Button
              variant="outline"
              className={TAP}
              disabled={state.busy || stoppedElsewhere}
              onClick={() => void state.stop(routine).then((ok) => ok && onStopped())}
            >
              Stop this routine
            </Button>
          )}
        </>
      }
    >
      <Field label="What" htmlFor="routine-title">
        <Input
          id="routine-title"
          value={draft.title}
          placeholder="Water filter"
          maxLength={200}
          aria-invalid={tried && !named}
          onChange={(e) => set({ title: e.target.value })}
          className={FIELD}
        />
        {tried && !named && <p className="text-meta text-err">Give it a name.</p>}
      </Field>

      <Field label="It comes back">
        <Segmented<From>
          label="How it comes back"
          value={draft.from}
          onChange={(from) => set({ from })}
          options={[
            { value: "done", label: "After I do it" },
            { value: "weekday", label: "Same weekday" },
            { value: "monthday", label: "Same date" },
          ]}
          className="self-start"
        />
      </Field>

      {draft.from === "done" && (
        <>
          <Field label="How long after" htmlFor="routine-every">
            <div className="flex gap-2">
              <Input
                id="routine-every"
                inputMode="numeric"
                value={draft.every}
                aria-invalid={rhythm === null}
                onChange={(e) => set({ every: e.target.value })}
                className={`${FIELD} w-20`}
              />
              <Pick<Unit> label="Days, weeks or months" items={UNITS} value={draft.unit} onChange={(unit) => set({ unit })} />
            </div>
            {rhythm === null && <p className="text-meta text-err">Use a whole number from 1 to 999.</p>}
          </Field>
          {gap !== null && (
            <Note lead={`You really do this about every ${gap} days.`} className="flex flex-col items-start gap-2">
              <Button variant="outline" className={TAP} onClick={() => set({ every: String(gap), unit: "days" })}>
                Use {gap} days
              </Button>
            </Note>
          )}
          <Field label="Last done" htmlFor="routine-last">
            <Input
              id="routine-last"
              type="date"
              max={today}
              value={draft.last}
              aria-invalid={lastIsWrong}
              onChange={(e) => set({ last: e.target.value })}
              className={`${FIELD} w-44`}
            />
            {lastIsWrong ? (
              <p className="text-meta text-err">Use today or an earlier day.</p>
            ) : (
              <p className="text-meta text-ink-2">A guess is fine. Leave it empty to start with it due today.</p>
            )}
          </Field>
        </>
      )}
      {draft.from === "weekday" && (
        <Field label="Day">
          <Pick label="Day" items={DAYS} value={String(draft.weekday)} onChange={(day) => set({ weekday: Number(day) })} />
        </Field>
      )}
      {draft.from === "monthday" && (
        <Field label="Day of the month" htmlFor="routine-day">
          <Input
            id="routine-day"
            inputMode="numeric"
            value={draft.day}
            aria-invalid={rhythm === null}
            onChange={(e) => set({ day: e.target.value })}
            className={`${FIELD} w-20`}
          />
          {rhythm === null && <p className="text-meta text-err">Use a day from 1 to 31.</p>}
        </Field>
      )}

    </DetailPanel>
  );
}
