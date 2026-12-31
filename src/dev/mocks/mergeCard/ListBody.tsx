import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import type { MergeView } from "@/api/merging";
import { EmptyState, ListRow, ListSection, SectionHead } from "@/components/system";
import { WORD_CLASS } from "@/features/merging/MergeBody";
import { clockWords, warningWords, type Tone } from "@/features/merging/words";

import type { MergeServer } from "./answers";
import { openCard } from "./place";

const GROUP_SHOWN = 5;
const REASONS_SHOWN = 2;

interface Line {
  view: MergeView;
  words: ReactNode;
}

interface Reason {
  tone: Tone;
  text: string;
}

const projectOf = (view: MergeView) => view.project?.name ?? "";

function reasonsOf(view: MergeView): Reason[] {
  if (view.live?.state === "failed") return [{ tone: "err", text: "Merged, but it did not go live" }];
  const about = { failed: view.checks.failed, additions: view.additions, undoes: view.undoes?.number };
  return view.warnings.map((code) => ({
    tone: code === "failing" ? "err" : code === "undo" ? "quiet" : "warn",
    text: warningWords(code, about),
  }));
}

function doneWords({ live, merged_at, undoes, deploys }: MergeView): string {
  const now = Date.now();
  if (live?.at) return undoes ? `Taken back at ${clockWords(live.at, now)}` : `Live since ${clockWords(live.at, now)}`;
  const merged = `Merged ${clockWords(merged_at!, now)}`;
  return deploys.by_itself ? `${merged}, going live` : `${merged}, you deploy it`;
}

function Group({ title, about, lines }: { title: string; about?: string; lines: Line[] }) {
  const [all, setAll] = useState(false);
  if (!lines.length) return null;
  const hidden = all ? 0 : lines.length - GROUP_SHOWN;
  const folds = hidden > 1;
  return (
    <section className="flex flex-col gap-1.5">
      <div>
        <SectionHead title={title} count={lines.length} />
        {about && <p className="px-0.5 text-meta text-muted-foreground">{about}</p>}
      </div>
      <ListSection>
        {(folds ? lines.slice(0, GROUP_SHOWN) : lines).map(({ view, words }) => (
          <ListRow
            key={view.card_id}
            flush
            wrap
            title={<span className="font-normal">{view.title}</span>}
            description={words}
            onClick={() => openCard(view.card_id)}
          />
        ))}
        {folds && (
          <ListRow
            flush
            title={<span className="font-normal text-ink-2">{hidden} more</span>}
            description={[...new Set(lines.slice(GROUP_SHOWN).map(({ view }) => projectOf(view)))].join(", ")}
            onClick={() => setAll(true)}
          />
        )}
      </ListSection>
    </section>
  );
}

function closerWords(view: MergeView, reasons: Reason[]): ReactNode {
  const more = reasons.length - REASONS_SHOWN;
  return (
    <>
      {projectOf(view)}
      {reasons.slice(0, REASONS_SHOWN).map(({ tone, text }) => (
        <span key={text}>
          {" · "}
          <span className={WORD_CLASS[tone]}>{text}</span>
        </span>
      ))}
      {more > 0 && <span className={WORD_CLASS.warn}>{` +${more}`}</span>}
    </>
  );
}

export function ListBody({ server, scroll }: { server: MergeServer; scroll: RefObject<number> }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = ref.current?.parentElement;
    if (!box) return;
    box.scrollTop = scroll.current;
    const keep = () => {
      scroll.current = box.scrollTop;
    };
    box.addEventListener("scroll", keep);
    return () => box.removeEventListener("scroll", keep);
  }, [scroll]);

  const rows = server.waiting().map((view) => ({ view, reasons: reasonsOf(view) }));
  const failed = ({ reasons }: (typeof rows)[number]) => Number(reasons[0]?.tone === "err");
  const closer = rows.filter(({ reasons }) => reasons.length > 0).sort((a, b) => failed(b) - failed(a));
  const ready = rows.filter(({ reasons }) => !reasons.length);
  return (
    <>
      <span ref={ref} hidden />
      {!rows.length && <EmptyState title="Nothing left to merge">A change shows here once it is ready for you.</EmptyState>}
      <Group title="Look closer" lines={closer.map(({ view, reasons }) => ({ view, words: closerWords(view, reasons) }))} />
      <Group
        title="Ready"
        about="Reviewed and checked. Live by itself once merged."
        lines={ready.map(({ view }) => ({ view, words: `${projectOf(view)}${view.deploys.by_itself ? "" : " · you deploy it"}` }))}
      />
      <Group title="Merged just now" lines={server.done().map((view) => ({ view, words: doneWords(view) }))} />
    </>
  );
}
