import { useLayoutEffect, useRef, useState, type RefObject } from "react";

import { EmptyState, ListRow, ListSection } from "@/components/system";
import { cn } from "@/lib/utils";

import { WORD_CLASS } from "./CardBody";
import { PROJECTS, type MergeCard, type Slug } from "./data";
import { openCard } from "./place";
import type { Merging } from "./useMerging";
import { doneWords, rowWords, type Tone } from "./words";

const GROUP_SHOWN = 4;

interface Line {
  card: MergeCard;
  tone: Tone;
  text: string;
}

const isLoud = ({ tone }: Line) => tone === "warn" || tone === "err";

function Group({ title, lines }: { title: string; lines: Line[] }) {
  const [all, setAll] = useState(false);
  const hidden = all ? 0 : lines.length - GROUP_SHOWN;
  const folds = hidden > 1;
  const same = lines.slice(GROUP_SHOWN).every(({ text }) => text === lines[lines.length - 1].text);
  return (
    <ListSection title={title}>
      {(folds ? lines.slice(0, GROUP_SHOWN) : lines).map(({ card, tone, text }) => (
        <ListRow
          key={card.id}
          flush
          wrap
          title={<span className="font-normal">{card.name}</span>}
          description={<span className={cn(WORD_CLASS[tone])}>{text}</span>}
          onClick={() => openCard(card.id)}
        />
      ))}
      {folds && (
        <ListRow
          flush
          title={<span className="font-normal text-ink-2">{hidden} more</span>}
          description={same ? lines[lines.length - 1].text : "Press to see them"}
          onClick={() => setAll(true)}
        />
      )}
    </ListSection>
  );
}

function linesOf(cards: MergeCard[], merging: Merging): Line[] {
  const lines = cards.map((card) => ({ card, ...rowWords(card, merging.stepOf(card.id).phase) }));
  return [...lines].sort((a, b) => Number(isLoud(b)) - Number(isLoud(a)));
}

export function listWords(merging: Merging): string {
  const count = merging.waiting.length;
  const loud = linesOf(merging.waiting, merging).filter(isLoud).length;
  if (!count) return "Nothing waits for you";
  return `${count} ${count === 1 ? "waits" : "wait"} for you${loud ? ` · ${loud} to look at more closely` : ""}`;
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

  const finished = merging.done.map((card): Line => {
    const { phase, at } = merging.stepOf(card.id);
    return { card, ...doneWords(card, phase, at) };
  });
  const failed = finished.filter(isLoud);
  const fine = finished.filter((line) => !isLoud(line));
  return (
    <>
      <span ref={ref} hidden />
      {failed.length > 0 && <Group title="Did not go live" lines={failed} />}
      {merging.waiting.length === 0 && <EmptyState title="Nothing left to merge">A change shows here once it is ready for you.</EmptyState>}
      {(Object.keys(PROJECTS) as Slug[]).map((slug) => {
        const lines = linesOf(
          merging.waiting.filter((c) => c.slug === slug),
          merging
        );
        return lines.length > 0 && <Group key={slug} title={PROJECTS[slug]} lines={lines} />;
      })}
      {fine.length > 0 && <Group title="Merged just now" lines={fine} />}
    </>
  );
}
