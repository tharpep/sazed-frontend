import { useState } from "react";
import { ArrowLeft, SlidersHorizontal } from "lucide-react";

import type { Item, List, View } from "@/api/lists";
import { ViewPicker } from "@/components/shell/ViewPicker";
import { Fold, Segmented } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestNote } from "@/features/notes/noteRequest";
import { usePanelTrail } from "@/features/projects/map/usePanelTrail";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";

import { isMany, isOut, isPending, NEWEST, shownIn, sortable, sorted, sortWord, standing, summary, ticks, titleOf, VIEW_WORD, viewsFor } from "./model";
import { ItemPanel, Problem, SetupPanel } from "./panels";
import { alsoKeep, change, keepFact } from "./store";
import { aboutItem, VIEWS } from "./views";

const TAP = "h-11 desk:h-8";

type Target = { kind: "item"; id: string } | { kind: "setup" };

interface OneListProps {
  list: List;
  lists: List[];
  problem: string | null;
  onBack: () => void;
}

function leaveField() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function AddRow({ onAdd }: { onAdd: (text: string) => Promise<boolean> }) {
  const [{ text, back }, setBox] = useState<{ text: string; back: string[] }>({ text: "", back: [] });
  return (
    <form
      className="flex max-w-xl gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const said = text.trim();
        if (!said) return;
        setBox({ text: back[0] ?? "", back: back.slice(1) });
        void onAdd(said).then((kept) => !kept && setBox((now) => (now.text ? { ...now, back: [...now.back, said] } : { ...now, text: said })));
      }}
    >
      <Input aria-label="Add to this list" placeholder="Paste a link or type a thing" maxLength={2000} value={text} onChange={(e) => setBox({ text: e.target.value, back })} className={cn(TAP, "flex-1")} />
      <Button type="submit" variant="outline" disabled={!text.trim()} className={TAP}>
        Add
      </Button>
    </form>
  );
}

export function OneList({ list, lists, problem, onBack }: OneListProps) {
  const { trail, open, close } = usePanelTrail<Target>();
  const [stage, setStage] = useState<number | null>(null);
  const [by, setBy] = useState(NEWEST);
  const isMobile = useIsMobile();
  const views = viewsFor(list);
  const view = list.view && views.includes(list.view) ? list.view : views[0];
  const Shown = VIEWS[view];
  const counts = list.steps.map((s, n) => ({ ...s, n, count: list.items.filter((i) => i.step === n).length })).filter((s) => !s.out && s.count > 0);
  const filter = counts.length > 1 && counts.some((c) => c.n === stage) ? stage : null;
  const sorts = view === "cards" && isMany(standing(list)) ? sortable(list) : [];
  const items = sorted(list, shownIn(view, list).filter((i) => filter === null || i.step === filter), sorts.length ? by : NEWEST);
  const out = list.items.filter((i) => isOut(list, i));
  const target = trail[trail.length - 1];
  const opened = target?.kind === "item" ? (list.items.find((i) => i.id === target.id) ?? null) : null;
  const openItem = (item: Item) => !isPending(item) && open({ kind: "item", id: item.id });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-1">
        <Button variant="ghost" aria-label="Back to lists" className={cn(TAP, "-ml-2.5 w-11 shrink-0 desk:w-8")} onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
        </Button>
        <div className="min-w-0 flex-1 pt-2 desk:pt-0.5">
          <h1 className="line-clamp-2 text-heading font-medium text-ink [overflow-wrap:anywhere]">{list.name}</h1>
          <p className="text-meta text-ink-2">{summary(list, ticks(list))}</p>
        </div>
        <Button variant="ghost" aria-label="Set up this list" className={cn(TAP, "-mr-2 min-w-11 shrink-0 desk:mr-0")} onClick={() => open({ kind: "setup" })}>
          <SlidersHorizontal aria-hidden="true" />
          <span className="phone:hidden">Set up</span>
        </Button>
      </div>
      {problem && <Problem text={problem} />}
      {(views.length > 1 || counts.length > 1) && (
        <div className="flex flex-wrap items-center gap-2">
          {views.length > 1 && (
            <Segmented label="How to show it" value={view} onChange={(next: View) => void change(list.id, { do: "setup", view: next })} options={views.map((v) => ({ value: v, label: VIEW_WORD[v] }))} />
          )}
          {counts.length > 1 && (
            <ViewPicker
              title="Only show"
              compact={!isMobile}
              choices={[{ id: "all", label: "All", count: standing(list).length }, ...counts.map((c) => ({ id: String(c.n), label: c.name, count: c.count }))]}
              value={filter === null ? "all" : String(filter)}
              onChange={(id) => setStage(id === "all" ? null : Number(id))}
            />
          )}
          {sorts.length > 0 && (
            <ViewPicker title="Sort by" prefix="Sort" compact={!isMobile} choices={[{ id: NEWEST, label: "Newest first" }, ...sorts.map((f) => ({ id: f.key, label: sortWord(f) }))]} value={by} onChange={setBy} />
          )}
        </div>
      )}
      <Shown list={list} items={items} onOpen={openItem} onStep={(i, n) => void change(list.id, { do: "set", item: i.id, step: n })} />
      <AddRow onAdd={(text) => change(list.id, { do: "add", text })} />
      {view === "ticks" && out.length > 0 && (
        <Button variant="ghost" className={cn(TAP, "-ml-2 self-start text-ink-2")} onClick={() => void change(list.id, { do: "clear" })}>
          Clear {out.length} ticked
        </Button>
      )}
      {view !== "ticks" && out.length > 0 && (
        <Fold title={list.steps.filter((s) => s.out).map((s) => s.name).join(", ")} summary={out.length}>
          <ul className="flex flex-col">
            {out.map((item) => (
              <li key={item.id}>
                <Button variant="ghost" onClick={() => openItem(item)} className="h-auto min-h-11 w-full justify-between gap-3 px-1 font-normal whitespace-normal desk:min-h-9">
                  <span className="text-left text-ink-2">{titleOf(item)}</span>
                  <span className="text-meta text-muted-foreground">{item.note ?? aboutItem(list, item).split(" · ")[0]}</span>
                </Button>
              </li>
            ))}
          </ul>
        </Fold>
      )}
      <ItemPanel
        list={list}
        lists={lists}
        item={opened}
        problem={problem}
        onClose={close}
        onSet={(item, next) => change(list.id, { do: "set", item: item.id, ...next })}
        onMove={(item, to) => {
          leaveField();
          close();
          void change(list.id, { do: "move", item: item.id, to });
        }}
        onRemove={(item) => {
          leaveField();
          close();
          void change(list.id, { do: "remove", item: item.id });
        }}
      />
      <SetupPanel
        open={target?.kind === "setup"}
        list={list}
        problem={problem}
        onClose={close}
        onRename={(name) => change(list.id, { do: "rename", name })}
        onSteps={(steps) => change(list.id, { do: "setup", steps })}
        onKeep={(key, on) => void keepFact(list.id, key, on)}
        onAsk={(label) => alsoKeep(list.id, label)}
        onAway={() => {
          onBack();
          void change(list.id, { do: "setup", away: true });
        }}
        onNote={() => requestNote(list.path)}
      />
    </div>
  );
}
