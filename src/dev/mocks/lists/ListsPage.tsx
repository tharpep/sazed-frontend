import { useState } from "react";
import { ArrowLeft, Plus, SlidersHorizontal } from "lucide-react";

import { ToolsRow } from "@/components/shell/ToolsRow";
import { EmptyState, Fold, Note, Segmented } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { PARKING, PARKING_FOUND } from "./data";
import { howMany, isOut, range, stageCounts, standing, ticks, VIEW_WORD, viewsFor, type Item, type List, type View } from "./model";
import { ItemPanel, SetupPanel } from "./panels";
import { Picture, shortFacts, shownIn, VIEWS } from "./views";

const TAP = "h-11 desk:h-8";
const LOOK_MS = 1200;

function summary(list: List, whole: boolean): string {
  const left = standing(list).length;
  const first = ticks(list) ? `${left} left` : howMany(list, left);
  return [first, range(list), ...(whole ? stageCounts(list) : [])].filter(Boolean).join(" · ");
}

function ListFrame({ list, onOpen }: { list: List; onOpen: () => void }) {
  const shown = standing(list);
  const pictured = shown.some((i) => i.picture);
  return (
    <Button
      variant="ghost"
      onClick={onOpen}
      className="h-auto w-full flex-col items-stretch justify-start gap-3 rounded-lg border border-line bg-surface p-3 text-left font-normal whitespace-normal hover:bg-raised/60 md:p-4"
    >
      <span className="flex flex-col gap-0.5">
        <span className="text-title font-medium text-ink">{list.name}</span>
        <span className="text-meta text-ink-2">{summary(list, true)}</span>
      </span>
      {pictured ? (
        <span className="grid grid-cols-4 gap-2">
          {shown.slice(0, 4).map((item) => (
            <Picture key={item.id} item={item} className="h-14 w-full rounded-md desk:h-20" />
          ))}
        </span>
      ) : (
        <span className="line-clamp-2 text-meta text-muted-foreground">{shown.map((i) => i.title).join(", ")}</span>
      )}
    </Button>
  );
}

interface Landed {
  item: Item;
  list: List;
}

function LandedNote({ landed, onLook, onUndo }: { landed: Landed; onLook: () => void; onUndo: () => void }) {
  const { item, list } = landed;
  return (
    <div role="status" className="flex items-center gap-3 rounded-lg border border-line bg-surface p-2">
      <Picture item={item} className="h-14 w-20 shrink-0 rounded-md" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body text-ink">
          <b className="font-medium">{item.title}</b> went on {list.name}
        </span>
        <span className="text-meta text-ink-2">{shortFacts(list, item)}</span>
      </span>
      <span className="flex shrink-0 flex-col desk:flex-row">
        <Button variant="ghost" className={cn(TAP, "text-primary")} onClick={onLook}>
          Open
        </Button>
        <Button variant="ghost" className={TAP} onClick={onUndo}>
          Undo
        </Button>
      </span>
    </div>
  );
}

function OneList({ list, lists, startView, startItem, startSetup, onBack, onList, onMove }: { list: List; lists: List[]; startView: View | null; startItem: string | null; startSetup: boolean; onBack: () => void; onList: (next: List) => void; onMove: (item: Item, to: string) => void }) {
  const views = viewsFor(list);
  const [picked, setPicked] = useState<View | null>(startView ?? list.view ?? null);
  const [openId, setOpenId] = useState<string | null>(startItem);
  const [setup, setSetup] = useState(startSetup);
  const [stage, setStage] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [naming, setNaming] = useState(list.name === "");
  const name = (said: string) => {
    onList({ ...list, name: said.trim() || "New list" });
    setNaming(false);
  };
  const view = picked && views.includes(picked) ? picked : views[0];
  const Shown = VIEWS[view];
  const counts = list.stages.map((s, n) => ({ ...s, n, count: list.items.filter((i) => i.stage === n).length })).filter((s) => !s.out && s.count > 0);
  const filter = counts.some((c) => c.n === stage) ? stage : null;
  const items = shownIn(view, list).filter((i) => filter === null || i.stage === filter);
  const out = view === "ticks" ? [] : list.items.filter((i) => isOut(list, i));
  const change = (next: Item) => onList({ ...list, items: list.items.map((i) => (i.id === next.id ? next : i)) });
  const add = () => {
    if (!text.trim()) return;
    onList({ ...list, items: [...list.items, { id: `new-${list.items.length}`, title: text.trim(), facts: {}, stage: 0, saved: "Today" }] });
    setText("");
  };
  const ask = (label: string) => {
    const fact = /park/i.test(label) ? PARKING : { key: label.toLowerCase(), label, kind: "words" as const };
    if (list.facts.some((f) => f.key === fact.key)) return;
    onList({ ...list, facts: [...list.facts, { ...fact, looking: true }] });
    setTimeout(
      () => onList({ ...list, facts: [...list.facts, fact], items: list.items.map((i) => (fact === PARKING && PARKING_FOUND[i.id] ? { ...i, facts: { ...i.facts, parking: { value: PARKING_FOUND[i.id], by: "page" } } } : i)) }),
      LOOK_MS
    );
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-1">
        <Button variant="ghost" aria-label="Back to lists" className={cn(TAP, "-ml-2.5 w-11 shrink-0 desk:w-8")} onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
        </Button>
        <div className="min-w-0 flex-1 pt-2 desk:pt-0.5">
          {naming ? (
            <Input autoFocus aria-label="Name this list" placeholder="Name this list" className={cn(TAP, "max-w-sm")} onBlur={(e) => name(e.target.value)} onKeyDown={(e) => e.key === "Enter" && name(e.currentTarget.value)} />
          ) : (
            <h1 className="text-heading font-medium text-ink">{list.name}</h1>
          )}
          <p className="text-meta text-ink-2">{summary(list, ticks(list))}</p>
        </div>
        <Button variant="ghost" aria-label="Set up this list" className={cn(TAP, "-mr-2 min-w-11 shrink-0 desk:mr-0")} onClick={() => setSetup(true)}>
          <SlidersHorizontal aria-hidden="true" />
          <span className="phone:hidden">{list.facts.length ? `Keeps ${list.facts.length} facts` : "Set up"}</span>
        </Button>
      </div>
      {views.length > 1 && <Segmented label="How to show it" value={view} onChange={setPicked} options={views.map((v) => ({ value: v, label: VIEW_WORD[v] }))} className="self-start" />}
      {counts.length > 1 && (
        <div role="group" aria-label="Only show" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 desk:mx-0 desk:flex-wrap desk:px-0">
          {[{ n: null, name: "All", count: standing(list).length }, ...counts].map((c) => (
            <Button key={c.name} variant="ghost" aria-pressed={filter === c.n} onClick={() => setStage(c.n)} className={cn(TAP, "shrink-0 font-normal aria-pressed:bg-raised aria-pressed:font-medium aria-pressed:text-ink")}>
              {c.name} <span className="font-mono text-caption text-muted-foreground">{c.count}</span>
            </Button>
          ))}
        </div>
      )}
      <Shown list={list} items={items} onOpen={(i) => setOpenId(i.id)} onStage={(i, n) => change({ ...i, stage: n })} />
      <form
        className="flex max-w-xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Input aria-label="Add to this list" placeholder="Paste a link or type a thing" value={text} onChange={(e) => setText(e.target.value)} className={cn(TAP, "flex-1")} />
        <Button type="submit" variant="outline" disabled={!text.trim()} className={TAP}>
          Add
        </Button>
      </form>
      {out.length > 0 && (
        <Fold title={list.stages[list.stages.length - 1].name} summary={out.length}>
          <ul className="flex flex-col">
            {out.map((item) => (
              <li key={item.id}>
                <Button variant="ghost" onClick={() => setOpenId(item.id)} className="h-auto min-h-11 w-full justify-between gap-3 px-1 font-normal whitespace-normal desk:min-h-9">
                  <span className="text-left text-ink-2">{item.title}</span>
                  <span className="text-meta text-muted-foreground">{item.note ?? shortFacts(list, item).split(" · ")[0]}</span>
                </Button>
              </li>
            ))}
          </ul>
        </Fold>
      )}
      <ItemPanel
        list={list}
        lists={lists}
        item={setup ? null : (list.items.find((i) => i.id === openId) ?? null)}
        onClose={() => setOpenId(null)}
        onChange={change}
        onMove={(to) => {
          const item = list.items.find((i) => i.id === openId);
          setOpenId(null);
          if (item) onMove(item, to);
        }}
        onRead={() => {
          const item = list.items.find((i) => i.id === openId);
          if (item) change({ ...item, blocked: false, facts: { ...item.facts, rent: { value: 1510, by: "page" }, beds: { value: 2, by: "page" }, size: { value: 890, by: "page" } } });
        }}
      />
      <SetupPanel open={setup} list={list} onClose={() => setSetup(false)} onChange={onList} onAsk={ask} onAway={() => {
        onList({ ...list, away: true });
        onBack();
      }} />
    </div>
  );
}

export type Load = "ready" | "failed" | "loading";

interface ListsPageProps {
  load: Load;
  start: List[];
  open: string | null;
  view: View | null;
  item: string | null;
  setup: boolean;
  landed: boolean;
}

export function ListsPage({ load, start, open, view, item, setup, landed }: ListsPageProps) {
  const [lists, setLists] = useState(start);
  const [openId, setOpenId] = useState(open);
  const [note, setNote] = useState(landed);
  const [jump, setJump] = useState(item);
  const list = lists.find((l) => l.id === openId);
  const first = lists[0];
  const here = lists.filter((l) => !l.away);
  const away = lists.filter((l) => l.away);
  const change = (next: List) => setLists((was) => was.map((l) => (l.id === next.id ? next : l)));
  const move = (moved: Item, to: string) =>
    setLists((was) => was.map((l) => (l.id === list?.id ? { ...l, items: l.items.filter((i) => i.id !== moved.id) } : l.id === to ? { ...l, items: [...l.items, { ...moved, stage: 0 }] } : l)));
  const make = () => {
    setLists((was) => [...was, { id: `made-${was.length}`, name: "", one: "thing", many: "things", facts: [], stages: [{ name: "To do" }, { name: "Ticked", out: true }], items: [] }]);
    setOpenId(`made-${lists.length}`);
  };
  return (
    <div className="h-full overflow-y-auto bg-bg">
      <div className="flex w-full flex-col px-4 py-4 pb-[calc(2rem+var(--view-strip-space,0px)+var(--capture-space,0px))] md:px-8">
        {!list && load === "ready" && <ToolsRow action={{ label: "New list", icon: Plus, onClick: make }} />}
        {load === "loading" && (
          <div role="status" aria-label="Loading your lists" className="grid gap-4 desk:grid-cols-2">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="h-36 animate-pulse rounded-lg border border-line bg-surface motion-reduce:animate-none" />
            ))}
          </div>
        )}
        {load === "failed" && (
          <div className="flex flex-col items-start gap-3">
            <Note tone="err" lead="Couldn't load your lists." role="alert">
              Nothing is lost. They live in your notes.
            </Note>
            <Button variant="outline" className={TAP}>
              Try again
            </Button>
          </div>
        )}
        {load === "ready" && list && (
          <OneList key={list.id} list={list} lists={lists} startView={view} startItem={jump} startSetup={setup} onBack={() => setOpenId(null)} onList={change} onMove={move} />
        )}
        {load === "ready" && !list && (
          <div className="flex flex-col gap-4">
            {note && first && (
              <LandedNote
                landed={{ item: first.items[0], list: first }}
                onLook={() => {
                  setJump(first.items[0].id);
                  setOpenId(first.id);
                }}
                onUndo={() => {
                  setNote(false);
                  change({ ...first, items: first.items.slice(1) });
                }}
              />
            )}
            {here.length === 0 ? (
              <EmptyState title="No lists yet" action={{ label: "New list", onClick: make }}>
                Save a few links of one kind, such as places to rent, and Sazed starts a list with their facts.
              </EmptyState>
            ) : (
              <ul className="grid items-start gap-4 desk:grid-cols-2">
                {here.map((l) => (
                  <li key={l.id}>
                    <ListFrame list={l} onOpen={() => setOpenId(l.id)} />
                  </li>
                ))}
              </ul>
            )}
            {away.length > 0 && (
              <Fold title="Put away" summary={away.length}>
                {away.map((l) => (
                  <div key={l.id} className="flex min-h-11 items-center justify-between gap-3 desk:min-h-9">
                    <span className="text-body text-ink-2">{l.name}</span>
                    <Button variant="ghost" className={TAP} onClick={() => change({ ...l, away: false })}>
                      Bring back
                    </Button>
                  </div>
                ))}
              </Fold>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
