import { useState } from "react";
import { ChevronRight } from "lucide-react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { Facts, ListMore, ListRow, ListSection } from "@/components/system";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MiniTrack } from "@/widgets/stepTrack";
import { NEEDS, NOTES, PROJECTS, RUNNING, SHIPPED_TOTAL, TODAY, type Item } from "./data";
import { dateLabel, FOUR_TABS, Head, OneLine, PhoneScreen, SearchButton, Spinner, StopButton } from "./parts";

const NEEDS_SHOWN = 3;
const RUNS_SHOWN = 2;
const NOTES_SHOWN = 2;

function TopBar({ needs }: { needs: number }) {
  return (
    <header className="flex h-(--phone-head-h) flex-none items-center gap-2 border-b border-line bg-bg pr-1 pl-4">
      <h1 className="text-title font-semibold">Home</h1>
      <span className="min-w-0 flex-1 truncate font-mono text-meta text-muted">
        {needs} need you · {RUNNING.length} running
      </span>
      <SearchButton />
    </header>
  );
}

export function HybridPhone() {
  const [cleared, setCleared] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const [sheet, setSheet] = useState<{ item: Item; open: boolean } | null>(null);
  const needs = NEEDS.filter((n) => !cleared.includes(n.id));
  const shown = all ? needs : needs.slice(0, NEEDS_SHOWN);
  const top = PROJECTS[0];

  const clear = (id: string) => {
    setCleared((c) => [...c, id]);
    setSheet((s) => s && { ...s, open: false });
  };

  return (
    <PhoneScreen header={<TopBar needs={needs.length} />} tabs={FOUR_TABS} homeCount={needs.length} className="gap-2 py-2">
      <section className="flex flex-col gap-1">
        <Head title="Needs you" count={needs.length} />
        <ListSection>
          {shown.map((item) => (
            <ListRow
              key={item.id}
              flush
              title={item.title}
              description={<OneLine>{item.line}</OneLine>}
              onClick={() => setSheet({ item, open: true })}
              action={
                <Button size="sm" className="h-11 px-3.5 desk:h-7" onClick={() => clear(item.id)}>
                  {item.act}
                </Button>
              }
            />
          ))}
          {!all && needs.length > NEEDS_SHOWN && (
            <ListMore flush count={needs.length - NEEDS_SHOWN} onClick={() => setAll(true)} />
          )}
        </ListSection>
      </section>

      <section className="flex flex-col gap-1">
        <Head title="Working" count={RUNNING.length} more="View all" />
        <ListSection>
          {RUNNING.slice(0, RUNS_SHOWN).map((run) => (
            <ListRow
              key={run.id}
              leading={<Spinner quiet={run.quiet} />}
              title={run.title}
              meta={run.meta}
              onClick={() => {}}
              action={<StopButton label={run.title} />}
            />
          ))}
        </ListSection>
      </section>

      <section className="flex flex-col gap-1">
        <Head title="Today" note={dateLabel(new Date())} />
        <div className="flex flex-col rounded-lg border border-line bg-surface px-3 py-1 text-meta">
          <p className="flex h-6 items-center truncate text-muted">{TODAY.note}</p>
          {TODAY.entries!.map((e) => (
            <p key={e.text} className="flex h-6 min-w-0 items-center gap-2">
              <span className="flex-none text-muted">{e.when}</span>
              <span className="truncate text-ink">{e.text}</span>
            </p>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-1">
        <Head title="Last notes" count={NOTES.length} more="View all" />
        <ListSection>
          {NOTES.slice(0, NOTES_SHOWN).map((n) => (
            <Button
              key={n.id}
              variant="ghost"
              className="h-11 w-full justify-start gap-2 rounded-none px-3 font-normal text-ink"
            >
              <span className="min-w-0 flex-1 truncate text-left">{n.title}</span>
              <span className="flex-none text-caption text-muted">{n.age}</span>
            </Button>
          ))}
        </ListSection>
      </section>

      <Button variant="outline" className="h-11 w-full justify-start gap-3 rounded-lg px-3 text-meta font-normal">
        <span className="flex-none text-ink">
          Projects <span className="font-mono text-muted">{PROJECTS.length}</span>
        </span>
        <span className="flex-none text-ink">
          Shipped <span className="font-mono text-muted">{SHIPPED_TOTAL}</span>
        </span>
        <span className="min-w-0 flex-1">
          <MiniTrack steps={top.steps} currentId={top.currentId} />
        </span>
        <ChevronRight aria-hidden="true" className="text-muted" />
      </Button>

      <DetailPanel
        open={sheet?.open ?? false}
        title={sheet?.item.title}
        description={sheet && `${sheet.item.state} · ${sheet.item.meta} ago`}
        onClose={() => setSheet((s) => s && { ...s, open: false })}
        footer={
          sheet && (
            <>
              <Button className="h-11 flex-1" onClick={() => clear(sheet.item.id)}>
                {sheet.item.act === "Merge" ? "Approve merge" : "Approve"}
              </Button>
              <Button variant="outline" className="h-11 flex-1" onClick={() => setSheet({ ...sheet, open: false })}>
                Not now
              </Button>
              <Button variant="ghost" className="h-11 flex-1 text-err hover:text-err" onClick={() => clear(sheet.item.id)}>
                Deny
              </Button>
            </>
          )
        }
      >
        {sheet && (
          <>
            <Badge variant="tag">{sheet.item.project}</Badge>
            {sheet.item.body.map((p) => (
              <p key={p} className="text-body text-ink-2">
                {p}
              </p>
            ))}
            <Facts rows={sheet.item.facts} />
          </>
        )}
      </DetailPanel>
    </PhoneScreen>
  );
}
