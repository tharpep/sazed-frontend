import { useState } from "react";

import { ListMore, ListRow, ListSection } from "@/components/system";
import { NEEDS, NOTES, RUNNING, TASKS_DUE, TODAY } from "./data";
import { Head, OneLine, PhoneScreen, Spinner, TODAY_TABS, TodayHeader } from "./parts";

const FIRST_ROWS = { needs: 2, working: 2, notes: 1 };

type Section = keyof typeof FIRST_ROWS;

export function ListPhone() {
  const [open, setOpen] = useState<Section[]>([]);
  const rows = <T,>(section: Section, list: T[]) => (open.includes(section) ? list : list.slice(0, FIRST_ROWS[section]));
  const more = (section: Section, total: number) =>
    !open.includes(section) &&
    total > FIRST_ROWS[section] && (
      <ListMore flush count={total - FIRST_ROWS[section]} onClick={() => setOpen((o) => [...o, section])} />
    );

  return (
    <PhoneScreen header={<TodayHeader />} tabs={TODAY_TABS} className="gap-2 py-2">
      <section className="flex flex-col gap-1">
        <Head title="Needs you" count={NEEDS.length} more="View all" />
        <ListSection>
          {rows("needs", NEEDS).map((item) => (
            <ListRow
              key={item.id}
              flush
              title={item.title}
              description={<OneLine>{item.state}</OneLine>}
              meta={item.meta}
              onClick={() => {}}
            />
          ))}
          {more("needs", NEEDS.length)}
        </ListSection>
      </section>

      <section className="flex flex-col gap-1">
        <Head title="Working" count={RUNNING.length} more="View all" />
        <ListSection>
          {rows("working", RUNNING).map((run) => (
            <ListRow
              key={run.id}
              leading={<Spinner quiet={run.quiet} />}
              title={run.title}
              description={<OneLine>{run.line}</OneLine>}
              meta={run.meta}
              onClick={() => {}}
            />
          ))}
          {more("working", RUNNING.length)}
        </ListSection>
      </section>

      <section className="flex flex-col gap-1">
        <Head title="Today" count={TASKS_DUE} note={TODAY.note ?? undefined} more="View all" />
        <ListSection>
          {TODAY.entries!.map((e) => (
            <ListRow
              key={e.text}
              flush
              title={e.text}
              description={<OneLine>Task due today</OneLine>}
              meta={e.when}
              onClick={() => {}}
            />
          ))}
        </ListSection>
      </section>

      <section className="flex flex-col gap-1">
        <Head title="Notes" count={NOTES.length} more="View all" />
        <ListSection>
          {rows("notes", NOTES).map((n) => (
            <ListRow
              key={n.id}
              flush
              title={n.title}
              description={<OneLine>{n.topic}</OneLine>}
              meta={n.age}
              onClick={() => {}}
            />
          ))}
          {more("notes", NOTES.length)}
        </ListSection>
      </section>
    </PhoneScreen>
  );
}
