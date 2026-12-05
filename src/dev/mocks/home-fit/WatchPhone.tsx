import { useState } from "react";
import { Plus } from "lucide-react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { Facts, ListRow, ListSection } from "@/components/system";
import { toneDot, type Tone } from "@/components/system/tone";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { LAST_LOOKED, NOTES, RUNNING, SINCE, TASKS_DUE, TODAY, type Since, type SinceKind } from "./data";
import { FOUR_TABS, Head, LineRow, OneLine, PhoneScreen, SearchButton, Spinner } from "./parts";

const RUNS_SHOWN = 3;

const KIND_TONE: Record<SinceKind, Tone> = {
  asks: "warn",
  failed: "err",
  shipped: "ok",
  waiting: "neutral",
};

const NOT_IN_THE_BRIEF = RUNNING.filter((run) => !run.quiet);

function TopBar({ asking }: { asking: number }) {
  return (
    <header className="flex h-(--phone-head-h) flex-none items-center gap-2 border-b border-line bg-bg pr-1 pl-4">
      <h1 className="text-title font-semibold">Home</h1>
      <span className="min-w-0 flex-1 truncate font-mono text-meta text-muted">
        {RUNNING.length} running{asking > 0 && ` · ${asking} asks you`}
      </span>
      <SearchButton />
    </header>
  );
}

interface Sheet {
  item: Since;
  open: boolean;
  asking: boolean;
}

export function WatchPhone() {
  const [answer, setAnswer] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const asking = answer ? 0 : SINCE.filter((s) => s.answers).length;
  const answered = `You answered "${answer}". It is running again.`;
  const show = (item: Since) => setSheet({ item, open: true, asking: Boolean(item.answers && !answer) });
  const close = () => setSheet((s) => s && { ...s, open: false });
  const reply = (text: string) => {
    setAnswer(text);
    close();
  };
  const shown = sheet?.item;
  const sheetAsks = sheet?.asking ?? false;
  const settled = Boolean(shown?.answers && !sheetAsks);

  return (
    <PhoneScreen header={<TopBar asking={asking} />} tabs={FOUR_TABS} homeCount={asking} className="gap-2 py-2">
      <section className="flex flex-col gap-1">
        <Head title="Since you last looked" note={LAST_LOOKED} />
        <ListSection>
          {SINCE.map((item) => {
            const done = Boolean(item.answers && answer);
            return (
              <ListRow
                key={item.id}
                leading={<span className={cn("size-2 rounded-full", toneDot[done ? "ok" : KIND_TONE[item.kind]])} />}
                title={item.title}
                description={<OneLine>{done ? answered : item.line}</OneLine>}
                meta={item.answers ? undefined : item.label}
                onClick={() => show(item)}
                action={
                  item.answers && !answer ? (
                    <Button size="sm" className="h-11 px-3.5 desk:h-7" onClick={() => show(item)}>
                      Answer
                    </Button>
                  ) : undefined
                }
              />
            );
          })}
        </ListSection>
      </section>

      <section className="flex flex-col gap-1">
        <Head title="Working" count={RUNNING.length} more="View all" />
        <ListSection>
          {NOT_IN_THE_BRIEF.slice(0, RUNS_SHOWN).map((run) => (
            <ListRow
              key={run.id}
              leading={<Spinner />}
              title={run.title}
              description={<OneLine>{run.line}</OneLine>}
              meta={run.meta}
              onClick={() => {}}
            />
          ))}
        </ListSection>
      </section>

      <section className="flex flex-col gap-1">
        <Head
          title="Notes"
          action={
            <Button variant="ghost" className="-my-2.5 h-11 gap-1 px-2 text-meta text-ink desk:my-0 desk:h-7">
              <Plus aria-hidden="true" />
              New note
            </Button>
          }
        />
        <ListSection>
          {NOTES.map((n) => (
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

      <LineRow label="Today" text={`${TASKS_DUE} tasks due · ${TODAY.note}`} />

      <DetailPanel
        open={sheet?.open ?? false}
        title={shown?.title}
        description={shown && (sheetAsks ? "Paused on a question" : settled ? "Running again" : shown.label)}
        onClose={close}
        footer={
          shown && (
            <>
              {sheetAsks &&
                shown.answers!.map((a) => (
                  <Button key={a} className="h-11 flex-1" onClick={() => reply(a)}>
                    {a}
                  </Button>
                ))}
              <Button variant="outline" className="h-11 flex-1" onClick={close}>
                {shown.where}
              </Button>
            </>
          )
        }
      >
        {shown && (
          <>
            {sheetAsks && <p className="text-body font-medium text-ink">{shown.line}</p>}
            {(settled ? [answered] : shown.body).map((p) => (
              <p key={p} className="text-body text-ink-2">
                {p}
              </p>
            ))}
            <Facts rows={shown.facts} />
          </>
        )}
      </DetailPanel>
    </PhoneScreen>
  );
}
