import { ListMore, ListRow, ListSection } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { NEEDS, NOTES, RUNNING, TASKS_DUE, TODAY } from "./data";
import { Head, LineRow, OneLine, PhoneScreen, TODAY_TABS, TodayHeader } from "./parts";

const NEEDS_SHOWN = 2;

const TILES = [
  { key: "needs", label: "Needs you", value: NEEDS.length, detail: "1 to merge", warn: true },
  { key: "running", label: "Running", value: RUNNING.length, detail: "1 quiet", warn: false },
  { key: "today", label: "Today", value: TASKS_DUE, detail: "tasks due", warn: false },
  { key: "notes", label: "Notes", value: NOTES.length, detail: `newest ${NOTES[0].age}`, warn: false },
];

export function TilesPhone() {
  const latest = NOTES[0];
  return (
    <PhoneScreen header={<TodayHeader />} tabs={TODAY_TABS} className="gap-3 py-3">
      <div className="grid grid-cols-4 gap-2">
        {TILES.map((t) => (
          <Button
            key={t.key}
            variant="outline"
            className="h-[84px] min-w-0 flex-col items-start justify-between rounded-lg px-2.5 py-2 text-left font-normal"
          >
            <span className="w-full truncate text-caption text-muted">{t.label}</span>
            <span className={cn("font-mono text-heading font-medium", t.warn ? "text-warn" : "text-ink")}>{t.value}</span>
            <span className="w-full truncate text-caption text-ink-2">{t.detail}</span>
          </Button>
        ))}
      </div>

      <section className="flex flex-col gap-1">
        <Head title="Needs you" count={NEEDS.length} more="View all" />
        <ListSection>
          {NEEDS.slice(0, NEEDS_SHOWN).map((item) => (
            <ListRow
              key={item.id}
              flush
              title={item.title}
              description={<OneLine>{item.line}</OneLine>}
              onClick={() => {}}
              action={
                <Button size="sm" className="h-11 px-3.5 desk:h-7">
                  {item.act}
                </Button>
              }
            />
          ))}
          <ListMore flush count={NEEDS.length - NEEDS_SHOWN} onClick={() => {}} />
        </ListSection>
      </section>

      <div className="flex flex-col gap-2">
        <LineRow label="Today" text={`${TODAY.note} ${TASKS_DUE} tasks due.`} />
        <LineRow label="Last note" text={latest.title} meta={latest.age} />
      </div>
    </PhoneScreen>
  );
}
