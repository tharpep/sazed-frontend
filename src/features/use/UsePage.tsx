import { useCallback, useEffect, useRef, useState } from "react";

import { DISPLAY_PAGE, getUse, type BuzzStep, type Device, type Opens, type Use, type Way, type Week } from "@/api/use";
import { EmptyState, Note, Page, Segmented } from "@/components/system";
import { Button } from "@/components/ui/button";
import { calendarDay } from "@/lib/calendarDay";
import { cn } from "@/lib/utils";
import { HUB_VIEWS, type HubId } from "@/nav/hubViews";

const TAP = "h-11 desk:h-8";
const PANEL = "rounded-lg border border-line bg-surface";

const DEVICES: readonly Device[] = ["phone", "pc", "wall"];
const WAYS: readonly (readonly [Way, string])[] = [
  ["share", "Share sheet"],
  ["key", "Save key"],
  ["typed", "Typed"],
  ["link", "Pasted link"],
];
const BUZZ_STEPS: readonly (readonly [BuzzStep, string])[] = [
  ["reached", "Reached you"],
  ["opened", "Opened"],
  ["wrong", "Still marked wrong"],
];

type Filter = "all" | Device;
const DEVICE: Record<Device, { label: string; fill: string; on: string }> = {
  phone: { label: "Phone", fill: "bg-primary", on: "on the phone" },
  pc: { label: "PC", fill: "bg-ink-2", on: "on the PC" },
  wall: { label: "Wall", fill: "bg-muted-foreground/55", on: "on the wall" },
};

const STACKS: (HubId | "wall")[][][] = [
  [["home", "chat", "work"], ["agents"]],
  [["system"], ["library", "apps", "wall"]],
];

const groupOf = (id: HubId | "wall") => {
  if (id === "wall") return { label: "Wall", pages: [{ key: DISPLAY_PAGE, label: "Display" }] };
  const hub = HUB_VIEWS.find((h) => h.id === id)!;
  return { label: hub.label, pages: hub.views.map((v) => ({ key: `${hub.id}:${v.id}`, label: v.label as string })) };
};
const PAGES = STACKS.flat(2).flatMap((id) => groupOf(id).pages);

const sum = (opens: Opens | undefined, filter: Filter) =>
  !opens ? 0 : filter === "all" ? opens.phone + opens.pc + opens.wall : opens[filter];
const total = (week: Record<string, Opens>, filter: Filter) => Object.values(week).reduce((n, o) => n + sum(o, filter), 0);
const figure = (n: number) => n.toLocaleString("en-US");
const signed = (n: number) => (n === 0 ? "same" : `${n > 0 ? "+" : "−"}${figure(Math.abs(n))}`);
const date = (day: string) => calendarDay(day)!.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const partWeek = (from: string, to: string) => calendarDay(to)!.getTime() - calendarDay(from)!.getTime() < 5.5 * 86_400_000;
const clock = (at: Date) => at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const none = (counts: object) => Object.values(counts).every((n) => !n);
const quiet = (week: Week<object> | null) => week !== null && none(week.now) && (!week.before || none(week.before));

export function UsePage() {
  const [use, setUse] = useState<Use | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(true);
  const [at, setAt] = useState<Date | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const running = useRef(false);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      setUse(await getUse());
      setAt(new Date());
      setFailed(false);
    } catch {
      setFailed(true);
    }
    running.current = false;
    setBusy(false);
  }, []);

  useEffect(() => void run(), [run]);

  const uncounted = use !== null && Object.keys(use.opens.now).length === 0 && !use.opens.before;
  const empty = uncounted && quiet(use.notes) && quiet(use.buzzes);
  const weekBefore = !use || !!(use.opens.before || use.notes?.before || use.buzzes?.before);

  return (
    <Page>
      <div className="@container min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-4 pb-[calc(2rem+var(--view-strip-space,0px)+var(--capture-space,0px))] md:px-8 md:py-6">
          <header className="flex items-baseline justify-between gap-3">
            <h1 className="text-title font-medium text-ink">What gets used</h1>
            {use && !uncounted && (
              <span className="text-meta text-muted-foreground tabular-nums">
                {use.from === use.to ? date(use.to) : `${date(use.from)} to ${date(use.to)}`}
              </span>
            )}
          </header>
          {failed && !use ? (
            <div className="flex flex-col items-start gap-3">
              <Note tone="err" lead="Couldn't load the counts." role="alert" className="w-full">
                Sazed didn't answer.
              </Note>
              <Button variant="outline" className={TAP} disabled={busy} onClick={() => void run()}>
                {busy ? "Trying" : "Try again"}
              </Button>
            </div>
          ) : empty ? (
            <EmptyState title="Nothing counted yet">Pages, saved notes and buzzes show here as you use them.</EmptyState>
          ) : (
            <>
              <div className="flex flex-col gap-3 desk:grid desk:grid-cols-[minmax(0,1fr)_auto] desk:items-center desk:gap-x-6 desk:gap-y-2">
                <Segmented
                  label="Device"
                  value={filter}
                  onChange={setFilter}
                  className="w-full [&>button]:flex-1 desk:col-start-2 desk:row-start-1 desk:w-auto desk:justify-self-end desk:[&>button]:flex-none"
                  options={[{ value: "all", label: "All" }, ...DEVICES.map((d) => ({ value: d as Filter, label: DEVICE[d].label }))]}
                />
                <div className="desk:col-start-1 desk:row-span-2 desk:row-start-1">
                  <Headline use={use} filter={filter} />
                </div>
                <Legend weekBefore={weekBefore} />
              </div>
              <PageMap use={uncounted ? null : use} filter={filter} />
              <div className="grid items-stretch gap-4 @[700px]:grid-cols-2">
                <Columns
                  title="Notes still kept"
                  steps={WAYS}
                  week={use ? use.notes : undefined}
                  total={(n) => n.share + n.key + n.typed + n.link}
                  failed="Couldn't load the notes count."
                  onRetry={() => void run()}
                  busy={busy}
                />
                <Columns
                  title="Buzzes"
                  steps={BUZZ_STEPS}
                  week={use ? use.buzzes : undefined}
                  failed="Couldn't load the buzz count."
                  onRetry={() => void run()}
                  busy={busy}
                />
              </div>
              <div className="flex min-h-11 items-center justify-between gap-3 desk:min-h-8">
                <span role="status" className={cn("text-meta", failed ? "text-warn" : "text-muted-foreground")}>
                  {!at ? "Loading" : failed ? `Couldn't refresh. Counted to ${clock(at)}.` : `Counted to ${clock(at)}`}
                </span>
                <Button variant="ghost" className={TAP} disabled={busy} onClick={() => void run()}>
                  {failed ? "Try again" : "Refresh"}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </Page>
  );
}

function Headline({ use, filter }: { use: Use | null; filter: Filter }) {
  if (!use) {
    return (
      <div className="flex flex-col gap-1" aria-hidden="true">
        <span className="my-1 h-5 w-56 rounded bg-raised" />
        <span className="my-0.5 h-8 w-72 max-w-full rounded bg-raised desk:h-4" />
      </div>
    );
  }
  const { now, before } = use.opens;
  if (!before && Object.keys(now).length === 0) {
    return (
      <div className="flex flex-col gap-1">
        <p className="text-heading font-medium text-ink">No pages counted yet</p>
        <p className="min-h-9 text-meta text-ink-2 desk:min-h-0">
          Pages show here as you use them. Notes and buzzes cover the last 7 days.
        </p>
      </div>
    );
  }
  const unopened = PAGES.filter((p) => !sum(now[p.key], filter));
  const stale = before ? unopened.filter((p) => !sum(before[p.key], filter)).length : null;
  const opens = total(now, filter);
  const change = before ? opens - total(before, filter) : null;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-heading font-medium text-ink tabular-nums">
        {unopened.length === 0
          ? `All ${PAGES.length} pages opened`
          : `${unopened.length} of ${PAGES.length} pages not opened`}
        {filter !== "all" && ` ${DEVICE[filter].on}`}
      </p>
      <p className="min-h-9 text-meta text-ink-2 tabular-nums desk:min-h-0">
        {stale ? `${stale} of them not the week before either. ` : ""}
        {figure(opens)} {opens === 1 ? "open" : "opens"}
        {change === null
          ? ". No week before yet."
          : change === 0
            ? ", the same as the week before."
            : `, ${figure(Math.abs(change))} ${change > 0 ? "more" : "fewer"} than the week before.`}
        {partWeek(use.from, use.to) && " Notes and buzzes cover 7 days."}
      </p>
    </div>
  );
}

function Legend({ weekBefore }: { weekBefore: boolean }) {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground desk:col-start-2 desk:row-start-2 desk:justify-self-end">
      {DEVICES.map((d) => (
        <span key={d} className="inline-flex items-center gap-1.5">
          <i className={cn("size-2 rounded-[2px]", DEVICE[d].fill)} />
          {DEVICE[d].label}
        </span>
      ))}
      {weekBefore && (
        <span className="inline-flex items-center gap-1.5">
          <i className="h-3 w-0.5 bg-ink" />
          Week before
        </span>
      )}
    </p>
  );
}

function PageMap({ use, filter }: { use: Use | null; filter: Filter }) {
  const scale = use
    ? Math.max(1, ...[use.opens.now, use.opens.before ?? {}].flatMap((w) => Object.values(w).map((o) => sum(o, filter))))
    : 1;
  return (
    <div className="grid grid-cols-2 items-start gap-2">
      {STACKS.map((half, i) => (
        <div key={i} className="grid min-w-0 items-start gap-2 @[700px]:grid-cols-2">
          {half.map((stack) => (
            <div key={stack[0]} className="flex min-w-0 flex-col gap-2">
              {stack.map((id) => (
                <Hub key={id} id={id} use={use} filter={filter} scale={scale} />
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function Hub({ id, use, filter, scale }: { id: HubId | "wall"; use: Use | null; filter: Filter; scale: number }) {
  const group = groupOf(id);
  return (
    <section aria-label={group.label} className={cn(PANEL, "flex flex-col gap-1 p-1")}>
      <h2 className="px-1.5 pt-1 text-caption text-muted-foreground">{group.label}</h2>
      <ul className="flex flex-col gap-0.5">
        {group.pages.map((page) => (
          <Bar key={page.key} label={page.label} use={use} page={page.key} filter={filter} scale={scale} />
        ))}
      </ul>
    </section>
  );
}

interface BarProps {
  label: string;
  page: string;
  use: Use | null;
  filter: Filter;
  scale: number;
}

function Bar({ label, page, use, filter, scale }: BarProps) {
  const now = use?.opens.now[page];
  const count = sum(now, filter);
  const before = use?.opens.before ? sum(use.opens.before[page], filter) : null;
  const unopened = use !== null && count === 0;
  const share = (n: number) => `${(n / scale) * 100}%`;
  const shown = DEVICES.filter((d) => (filter === "all" || filter === d) && now?.[d]);
  return (
    <li
      className={cn(
        "flex flex-col gap-1 rounded-md border px-1.5 py-1",
        unopened ? "border-dashed border-muted-foreground bg-raised" : "border-transparent"
      )}
    >
      <div className="flex flex-wrap items-baseline justify-end gap-x-1.5">
        <span className="mr-auto text-caption whitespace-nowrap text-ink">{label}</span>
        {use && before !== null && (count !== 0 || before !== 0) && (
          <span className="text-caption text-muted-foreground tabular-nums" aria-hidden="true">
            {signed(count - before)}
          </span>
        )}
        <span className={cn("font-mono text-body tabular-nums", unopened ? "text-muted-foreground" : "font-medium text-ink")}>
          {use ? figure(count) : "\u00a0"}
        </span>
      </div>
      <div className="relative h-1.5" aria-hidden="true">
        <div className={cn("flex h-full overflow-hidden rounded-full", unopened ? "bg-line" : "bg-raised")}>
          {shown.map((d) => (
            <i key={d} className={cn("h-full min-w-0.5", DEVICE[d].fill)} style={{ width: share(now![d]) }} />
          ))}
        </div>
        {!!before && <i className="absolute -top-[3px] h-3 w-1 -translate-x-1/2 border-x border-surface bg-ink" style={{ left: share(before) }} />}
      </div>
      {use && (
        <span className="sr-only">
          {DEVICES.map((d) => `${DEVICE[d].label} ${now?.[d] ?? 0}`).join(", ")}
          {before !== null && `, week before ${before}`}
        </span>
      )}
    </li>
  );
}

interface ColumnsProps<K extends string> {
  title: string;
  steps: readonly (readonly [K, string])[];
  week: Week<Record<K, number>> | null | undefined;
  total?: (now: Record<K, number>) => number;
  failed: string;
  onRetry: () => void;
  busy: boolean;
}

function Columns<K extends string>({ title, steps, week, total, failed, onRetry, busy }: ColumnsProps<K>) {
  const scale = week
    ? Math.max(1, ...steps.flatMap(([key]) => [week.now[key], week.before?.[key] ?? 0]))
    : 1;
  const share = (n: number) => `${(n / scale) * 100}%`;
  return (
    <section aria-label={title} className={cn(PANEL, "flex flex-col gap-3 p-3")}>
      <h2 className="flex items-baseline gap-2 text-body font-medium text-ink">
        {title}
        {week && total && <span className="font-mono text-meta font-normal text-muted-foreground">{figure(total(week.now))}</span>}
        {week && !week.before && <span className="ml-auto text-caption font-normal text-muted-foreground">No week before</span>}
      </h2>
      {week === null ? (
        <div className="flex flex-1 flex-col items-start justify-center gap-2">
          <Note tone="err" className="w-full">
            {failed}
          </Note>
          <Button variant="outline" className={TAP} disabled={busy} onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : (
        <ul className="grid auto-cols-fr grid-flow-col gap-2">
          {steps.map(([key, label]) => {
            const now = week?.now[key] ?? 0;
            const before = week?.before?.[key];
            return (
              <li key={key} className="flex min-w-0 flex-col items-center gap-1 text-center">
                <span className="font-mono text-heading font-medium text-ink tabular-nums">{week ? figure(now) : "\u00a0"}</span>
                <div className="relative h-14 w-full max-w-14" aria-hidden="true">
                  <i className="absolute inset-x-0 bottom-0 h-px bg-line" />
                  {week && <i className="absolute inset-x-2 bottom-0 rounded-t-[3px] bg-ink-2" style={{ height: share(now) }} />}
                  {!!before && <i className="absolute inset-x-0 h-1 translate-y-1/2 border-y border-surface bg-ink" style={{ bottom: share(before) }} />}
                </div>
                <span className="text-caption text-ink-2">{label}</span>
                <span className="min-h-4 text-caption text-muted-foreground tabular-nums">
                  {before !== undefined && signed(now - before)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
