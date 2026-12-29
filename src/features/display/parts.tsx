import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";
import type { Chip, Item, Tone } from "./items";
import { createHold, swallowNextClick } from "./rowHold";

export const RowTapContext = createContext<((key: string) => void) | null>(null);

const TONE_TEXT: Record<Tone, string> = { normal: "", attention: "text-warn", problem: "text-err" };

export function Chips({ chips, small = false }: { chips: Chip[]; small?: boolean }) {
  return (
    <div className={cn("flex flex-wrap", small ? "gap-1.5" : "gap-2")}>
      {chips.map((c) => (
        <span
          key={c.key}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface text-ink-2",
            small ? "px-2.5 py-0.5 text-[12px]" : "px-3 py-1 text-[14px]",
            TONE_TEXT[c.tone]
          )}
        >
          {c.tone !== "normal" && (
            <i className={cn("size-2 rounded-full", c.tone === "attention" ? "bg-warn" : "bg-err")} aria-hidden="true" />
          )}
          {c.label}
        </span>
      ))}
    </div>
  );
}

/** Hides every `[data-fit]` line that would be cut off at the bottom, so a card shows whole rows
 * only, however tall its box is. */
function useFit(ref: React.RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const fit = () => {
      const lines = [...box.querySelectorAll<HTMLElement>("[data-fit]")];
      lines.forEach((l) => (l.style.visibility = ""));
      const bottom = box.getBoundingClientRect().bottom;
      let full = false;
      for (const l of lines) {
        full ||= l.getBoundingClientRect().bottom > bottom + 0.5;
        if (full) l.style.visibility = "hidden";
      }
      lines.forEach((l, i) => {
        const next = lines[i + 1];
        if (l.dataset.fit === "label" && (!next || next.style.visibility === "hidden")) l.style.visibility = "hidden";
      });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  });
}

export function Card({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  const body = useRef<HTMLDivElement>(null);
  useFit(body);
  return (
    <section
      aria-label={title}
      className={cn("flex min-h-0 flex-col overflow-hidden rounded-[14px] border border-line bg-surface px-5 pb-4 pt-4", className)}
    >
      <h2 className="mb-1 truncate text-[14px] font-normal text-muted-foreground">{title}</h2>
      <div ref={body} className="min-h-0 flex-1 overflow-hidden">
        {children}
      </div>
    </section>
  );
}

const ROW_CLASS = {
  sm: "grid-cols-[3.5rem_minmax(0,1fr)] gap-2 py-1.5",
  md: "grid-cols-[6.25rem_minmax(0,1fr)_auto] gap-3 py-2.5",
  line: "grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-x-3 py-1.5",
  stacked: "grid-cols-[3.5rem_minmax(0,1fr)] gap-x-3 py-1.5",
};

export function Row({ item, size = "md", oneLine = false }: { item: Item; size?: keyof typeof ROW_CLASS; oneLine?: boolean }) {
  const onTap = useContext(RowTapContext);
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;
  const [hold] = useState(() =>
    createHold(() => {
      swallowNextClick();
      onTapRef.current?.(item.key);
    })
  );
  useEffect(() => hold.cancel, [hold]);
  const timeLike = /\d/.test(item.when);
  const tappable = size !== "sm" && onTap !== null;
  const Tag = tappable ? "button" : "div";
  return (
    <Tag
      data-fit
      {...(tappable
        ? {
            type: "button" as const,
            onPointerDown: (e: React.PointerEvent) => hold.down(e.clientX, e.clientY),
            onPointerMove: (e: React.PointerEvent) => hold.move(e.clientX, e.clientY),
            onPointerUp: hold.cancel,
            onPointerCancel: hold.cancel,
            onPointerLeave: hold.cancel,
            onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
            // A pointer click is a tap and asks nothing; a keyboard press (detail 0) is deliberate.
            onClick: (e: React.MouseEvent) => e.detail === 0 && onTap(item.key),
          }
        : {})}
      className={cn(
        "grid w-full items-baseline border-t border-line text-left first:border-t-0",
        ROW_CLASS[size]
      )}
    >
      <span
        className={cn(
          "truncate text-ink-2",
          size === "md" ? "text-[15px]" : size === "sm" ? "text-[13px]" : "text-body",
          timeLike && "font-mono tabular-nums",
          TONE_TEXT[item.tone]
        )}
      >
        {item.when}
      </span>
      <span className={cn(oneLine ? "line-clamp-1" : "line-clamp-2", "text-ink", size === "sm" ? "text-[14px] leading-[19px]" : "text-[18px] leading-6")}>
        {item.title}
      </span>
      {size !== "sm" && item.meta && <span className={cn("text-body text-muted-foreground", size === "stacked" && "col-start-2")}>{item.meta}</span>}
    </Tag>
  );
}

export function FarRow({ item }: { item: Item }) {
  return (
    <div className="line-clamp-2 text-[22px] leading-7 text-ink">
      <span className={cn("mr-2.5 text-ink-2", /\d/.test(item.when) && "font-mono tabular-nums", TONE_TEXT[item.tone])}>{item.when}</span>
      {item.title}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p data-fit className="py-2.5 text-[18px] leading-6 text-ink-2">{children}</p>;
}

const RETURN_MS = 60_000;

/** One card at a time with dots, swiped sideways. It rests on the first card and slides back
 * there a minute after the last touch, so what you glance for is where you left it. */
export function Carousel({ cards, onVisible }: { cards: { key: string; node: ReactNode }[]; onVisible: (key: string) => void }) {
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const current = Math.min(index, cards.length - 1);
  const visibleKey = cards[current].key;

  useEffect(() => {
    onVisible(visibleKey);
  }, [visibleKey, onVisible]);

  useEffect(() => {
    if (current === 0) return;
    const id = setTimeout(() => setIndex(0), RETURN_MS);
    return () => clearTimeout(id);
  }, [current]);

  function go(i: number) {
    setIndex((i + cards.length) % cards.length);
  }

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      onPointerDown={(e) => {
        startX.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (startX.current === null) return;
        const dx = e.clientX - startX.current;
        startX.current = null;
        if (Math.abs(dx) > 48) go(current + (dx < 0 ? 1 : -1));
      }}
      style={{ touchAction: "pan-y" }}
    >
      <div className="min-h-0 flex-1 [&>*]:h-full [&>section]:pb-12">{cards[current].node}</div>
      <div className="absolute inset-x-0 bottom-0.5 flex justify-center" role="tablist" aria-label="Cards">
        {cards.map((c, i) => (
          <button
            key={c.key}
            type="button"
            role="tab"
            aria-selected={i === current}
            aria-label={c.key}
            onClick={() => go(i)}
            className="grid size-11 place-items-center"
          >
            <i className={cn("size-[7px] rounded-full", i === current ? "bg-ink-2" : "bg-line")} />
          </button>
        ))}
      </div>
    </div>
  );
}
