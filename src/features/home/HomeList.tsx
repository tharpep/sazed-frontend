import { useRef, type KeyboardEvent } from "react";

import { ListMore, ListRow, SectionHead } from "@/components/system";
import { openMainConversation } from "@/features/chat/openSession";
import { cn } from "@/lib/utils";

import { neighbourKey, nothingNew, type Extra, type Row, type Section } from "./desktopList";
import { rowView } from "./desktopRow";
import { goTo } from "./homeNav";
import { confirmationsTitle, nothingNewLine, shippedHead, sinceNote } from "./phoneBrief";
import { isWarn } from "./sessions";

interface ListProps {
  sections: Section[];
  selected: string | null;
  projectOf: ReadonlyMap<string, string>;
  sinceEpochMs: number;
  marked: boolean;
  onSelect: (key: string) => void;
  onShowAllShipped: () => void;
  onShowAllPlans: () => void;
}

const toBoard = () => goTo({ hub: "work", view: "board" });

function OneLine({ children, className }: { children: string; className?: string }) {
  return <span className={cn("block truncate", className)}>{children}</span>;
}

function ExtraRow({ extra, onShowAllShipped, onShowAllPlans }: { extra: Extra; onShowAllShipped: () => void; onShowAllPlans: () => void }) {
  switch (extra.kind) {
    case "confirmations":
      return (
        <ListRow
          flush
          title={confirmationsTitle(extra.count)}
          description="Answer them in the conversation."
          onClick={() => void openMainConversation()}
        />
      );
    case "moreShipped":
      return <ListMore flush count={extra.count} onClick={onShowAllShipped} />;
    case "morePlans":
      return <ListMore flush count={extra.count} onClick={onShowAllPlans} />;
    case "readyToStart":
      return (
        <ListRow
          flush
          title={`${extra.count} ready to start`}
          description="Cards with approved plans. Start them from the board."
          onClick={toBoard}
        />
      );
    case "moreReady":
      return <ListRow flush title={<span className="font-normal text-ink-2">{extra.count} more on the board</span>} onClick={toBoard} />;
  }
}

function RowItem({ row, selected, projectOf, onSelect }: { row: Row; selected: boolean; projectOf: ReadonlyMap<string, string>; onSelect: (key: string) => void }) {
  const view = rowView(row, projectOf);
  const quiet = row.source.kind === "session" && isWarn(row.source.session.status);
  return (
    <div data-row-key={row.key} aria-current={selected ? "true" : undefined} className={cn(selected && "bg-raised")}>
      <ListRow
        flush
        title={view.title}
        description={<OneLine className={cn(quiet && "text-warn")}>{view.line}</OneLine>}
        meta={view.meta}
        onClick={() => onSelect(row.key)}
      />
    </div>
  );
}

export function HomeList({ sections, selected, projectOf, sinceEpochMs, marked, onSelect, onShowAllShipped, onShowAllPlans }: ListProps) {
  const nav = useRef<HTMLElement>(null);
  const now = Date.now();

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const key = neighbourKey(sections, selected, e.key === "ArrowDown" ? 1 : -1);
    if (!key) return;
    onSelect(key);
    const rows = nav.current?.querySelectorAll<HTMLElement>("[data-row-key]") ?? [];
    [...rows].find((el) => el.dataset.rowKey === key)?.querySelector("button")?.focus();
  }

  return (
    <nav ref={nav} aria-label="Home list" onKeyDown={onKeyDown} className="w-[360px] flex-none overflow-y-auto border-r border-line">
      <p className="px-4 pt-3 pb-2 text-caption text-muted">
        Since you last looked <span className="text-ink-2">{sinceNote(sinceEpochMs, marked, now)}</span>
      </p>
      {nothingNew(sections) && <p className="px-4 pb-3 text-meta text-ink-2">{nothingNewLine(sinceEpochMs, marked, now)}</p>}
      {sections.map((s) => (
        <section key={s.id} aria-label={s.title} className="flex flex-col">
          <SectionHead
            title={s.id === "shipped" ? shippedHead(sinceEpochMs, now) : s.title}
            count={s.count}
            className="sticky top-0 z-10 h-9 items-center border-b border-line bg-bg px-4"
          />
          <div className="flex flex-col divide-y divide-line">
            {s.rows.map((row) => (
              <RowItem key={row.key} row={row} selected={row.key === selected} projectOf={projectOf} onSelect={onSelect} />
            ))}
            {s.extras.map((extra) => (
              <ExtraRow key={extra.key} extra={extra} onShowAllShipped={onShowAllShipped} onShowAllPlans={onShowAllPlans} />
            ))}
          </div>
        </section>
      ))}
    </nav>
  );
}
