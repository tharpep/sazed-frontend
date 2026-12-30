import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import { EmptyState, ListRow, ListSection, SectionHead } from "@/components/system";

import { WORD_CLASS } from "./CardBody";
import { PROJECTS, type MergeCard } from "./data";
import { openCard } from "./place";
import type { Merging } from "./useMerging";
import { doneWords, reasonsOf } from "./words";

const GROUP_SHOWN = 5;
const REASONS_SHOWN = 2;

interface Line {
  card: MergeCard;
  words: ReactNode;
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
        {(folds ? lines.slice(0, GROUP_SHOWN) : lines).map(({ card, words }) => (
          <ListRow
            key={card.id}
            flush
            wrap
            title={<span className="font-normal">{card.name}</span>}
            description={words}
            onClick={() => openCard(card.id)}
          />
        ))}
        {folds && (
          <ListRow
            flush
            title={<span className="font-normal text-ink-2">{hidden} more</span>}
            description={[...new Set(lines.slice(GROUP_SHOWN).map(({ card }) => PROJECTS[card.slug]))].join(", ")}
            onClick={() => setAll(true)}
          />
        )}
      </ListSection>
    </section>
  );
}

function closerWords(card: MergeCard, reasons: ReturnType<typeof reasonsOf>): ReactNode {
  const more = reasons.length - REASONS_SHOWN;
  return (
    <>
      {PROJECTS[card.slug]}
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

export function ListBody({ merging, scroll }: { merging: Merging; scroll: RefObject<number> }) {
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

  const rows = merging.waiting.map((card) => ({ card, reasons: reasonsOf(card, merging.stepOf(card.id)) }));
  const failed = ({ reasons }: (typeof rows)[number]) => Number(reasons[0].tone === "err");
  const closer = rows.filter(({ reasons }) => reasons.length > 0).sort((a, b) => failed(b) - failed(a));
  const ready = rows.filter(({ reasons }) => !reasons.length);
  return (
    <>
      <span ref={ref} hidden />
      {!rows.length && <EmptyState title="Nothing left to merge">A change shows here once it is ready for you.</EmptyState>}
      <Group title="Look closer" lines={closer.map(({ card, reasons }) => ({ card, words: closerWords(card, reasons) }))} />
      <Group
        title="Ready"
        about="Reviewed and checked. Live by itself once merged."
        lines={ready.map(({ card }) => ({ card, words: `${PROJECTS[card.slug]}${card.goesLive ? "" : " · you deploy it"}` }))}
      />
      <Group title="Merged just now" lines={merging.done.map((card) => ({ card, words: doneWords(card, merging.stepOf(card.id)) }))} />
    </>
  );
}
