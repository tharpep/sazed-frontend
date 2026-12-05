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
    <header className="flex h-12 flex-none items-center gap-2 border-b border-line bg-bg pr-1 pl-4">
      <h1 className="text-title font-semibold">Home</h1>
      <span className="min-w-0 flex-1 truncate font-mono text-meta text-muted">
        {RUNNING.length} running{asking > 0 && ` · ${asking} asks you`}
      </span>
      <SearchButton />
    </header>
  );
}

export function WatchPhone() {
  const [answer, setAnswer] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ item: Since; open: boolean } | null>(null);
  const asking = answer ? 0 : SINCE.filter((s) => s.answers).length;
  const close = () => setSheet((s) => s && { ...s, open: false });
  const reply = (text: string) => {
    setAnswer(text);
    close();
  };
  const open = sheet?.item;
  const openAsks = Boolean(open?.answers && !answer);

  return (
    <PhoneScreen header={<TopBar asking={asking} />} tabs={FOUR_TABS} homeCount={asking} className="gap-2 py-2">
      <section className="flex flex-col gap-1">
        <Head title="Since you last looked" note={LAST_LOOKED} />
        <ListSection>
          {SINCE.map((item) => {
            const answered = Boolean(item.answers && answer);
            return (
              <ListRow
                key={item.id}
                leading={<span className={cn("size-2 rounded-full", toneDot[answered ? "ok" : KIND_TONE[item.kind]])} />}
                title={item.title}
                description={<OneLine>{answered ? `You answered ${answer}. It is running again.` : item.line}</OneLine>}
                meta={item.answers ? undefined : item.label}
                onClick={() => setSheet({ item, open: true })}
                action={
                  item.answers && !answer ? (
                    <Button size="sm" className="h-11 px-3.5 desk:h-7" onClick={() => setSheet({ item, open: true })}>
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
        title={open?.title}
        description={open && (openAsks ? "Paused on a question" : open.label)}
        onClose={close}
        footer={
          open &&
          (openAsks ? (
            <>
              {open.answers!.map((a) => (
                <Button key={a} className="h-11 flex-1" onClick={() => reply(a)}>
                  {a}
                </Button>
              ))}
              <Button variant="outline" className="h-11 flex-1" onClick={close}>
                {open.where}
              </Button>
            </>
          ) : (
            <Button variant="outline" className="h-11 flex-1" onClick={close}>
              {open.where}
            </Button>
          ))
        }
      >
        {open && (
          <>
            {openAsks && <p className="text-body font-medium text-ink">{open.line}</p>}
            {open.body.map((p) => (
              <p key={p} className="text-body text-ink-2">
                {p}
              </p>
            ))}
            <Facts rows={open.facts} />
          </>
        )}
      </DetailPanel>
    </PhoneScreen>
  );
}
