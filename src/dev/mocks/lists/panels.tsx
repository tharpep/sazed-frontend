import { useState } from "react";
import { Pencil } from "lucide-react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { Fold, Note } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { held, kept, say, ticks, type Fact, type FactValue, type Item, type List } from "./model";
import { PickList, Picture } from "./views";

const TAP = "h-11 desk:h-8";

function FactLine({ fact, item, onSet }: { fact: Fact; item: Item; onSet: (value: FactValue) => void }) {
  const has = item.facts[fact.key];
  const [draft, setDraft] = useState<string | null>(null);
  const save = () => {
    const text = (draft ?? "").trim();
    if (text) onSet(fact.kind === "money" || fact.kind === "number" ? Number(text.replace(/[^\d.]/g, "")) : fact.kind === "yes" ? /^y/i.test(text) : text);
    setDraft(null);
  };
  return (
    <div className="flex min-h-11 items-center gap-3 border-b border-line last:border-b-0 desk:min-h-9">
      <span className="w-28 shrink-0 text-meta text-muted-foreground">{fact.label}</span>
      {draft === null ? (
        <Button variant="ghost" aria-label={`Change ${fact.label.toLowerCase()}`} onClick={() => setDraft(has ? String(has.value) : "")} className="h-auto min-h-11 min-w-0 flex-1 justify-between gap-2 px-2 font-normal whitespace-normal desk:min-h-8">
          <span className={cn("text-left text-body", has ? "text-ink" : "text-muted-foreground")}>{has ? say(fact, has.value) : fact.looking ? "Looking…" : item.blocked ? "Not read" : item.url ? "The page doesn't say" : "Not filled in"}</span>
          <span className="flex shrink-0 items-center gap-2 text-caption text-muted-foreground">
            {has?.by === "you" && "yours"}
            <Pencil className="size-3.5" aria-hidden="true" />
          </span>
        </Button>
      ) : (
        <Input autoFocus aria-label={fact.label} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={save} onKeyDown={(e) => e.key === "Enter" && save()} className={cn(TAP, "flex-1")} />
      )}
    </div>
  );
}

interface ItemPanelProps {
  list: List;
  lists: List[];
  item: Item | null;
  onClose: () => void;
  onChange: (next: Item) => void;
  onMove: (to: string) => void;
  onRead: () => void;
}

export function ItemPanel({ list, lists, item, onClose, onChange, onMove, onRead }: ItemPanelProps) {
  const [words, setWords] = useState("");
  const [trying, setTrying] = useState(false);
  const [tried, setTried] = useState(false);
  const tryAgain = () => {
    setTrying(true);
    setTimeout(() => {
      setTrying(false);
      setTried(true);
    }, 900);
  };
  return (
    <DetailPanel
      open={item !== null}
      title={item?.title}
      description={item && `${item.site ? `${item.site} · ` : ""}saved ${item.saved}`}
      onClose={onClose}
      itemKey={item?.id}
      footer={
        item && (
          <>
            {item.url && (
              <Button className={TAP} render={<a href={item.url} target="_blank" rel="noreferrer" />} nativeButton={false}>
                Open the page
              </Button>
            )}
            <PickList label="Move to…" lists={lists.filter((l) => l.id !== list.id)} onPick={onMove} />
          </>
        )
      }
    >
      {item && (
        <div className="flex flex-col gap-4">
          {item.picture && <Picture item={item} className="h-44 w-full rounded-lg" />}
          <div role="group" aria-label="Where it stands" className="flex flex-wrap gap-1.5">
            {list.stages.map((stage, n) => (
              <Button key={stage.name} variant="outline" aria-pressed={n === item.stage} className={cn(TAP, "font-normal aria-pressed:border-ink aria-pressed:bg-raised aria-pressed:font-medium")} onClick={() => onChange({ ...item, stage: n, on: n === item.stage ? item.on : undefined })}>
                {stage.name}
              </Button>
            ))}
          </div>
          {!ticks(list) && item.stage > 0 && !list.stages[item.stage].out && (
            <label className="-mt-1 flex items-center gap-3 text-meta text-muted-foreground">
              {list.stages[item.stage].name} on
              <Input type="date" value={item.on ?? ""} onChange={(e) => onChange({ ...item, on: e.target.value || undefined })} className={cn(TAP, "w-44")} />
            </label>
          )}
          {item.blocked && (
            <div className="flex flex-col gap-2">
              <Note tone="warn" lead="Sazed couldn't open this page.">
                The link is saved. You can fill in what matters below.
              </Note>
              <Button variant="outline" disabled={trying} className={cn(TAP, "self-start")} onClick={tryAgain}>
                {trying ? "Trying…" : "Try again"}
              </Button>
              {tried && !trying && (
                <p role="status" className="text-meta text-ink-2">
                  Still shut. Some sites let only people in.
                </p>
              )}
              <Fold title="Paste the page instead">
                <div className="flex flex-col gap-2">
                  <p className="text-meta text-ink-2">Open the page, copy all of it, and paste it here. Sazed picks out the facts.</p>
                  <Textarea aria-label="The page's words" value={words} onChange={(e) => setWords(e.target.value)} />
                  <Button variant="outline" disabled={!words.trim()} className={cn(TAP, "self-start")} onClick={onRead}>
                    Pick out the facts
                  </Button>
                </div>
              </Fold>
            </div>
          )}
          {kept(list).length > 0 && (
            <div>
              {kept(list).map((fact) => (
                <FactLine key={`${item.id}:${fact.key}`} fact={fact} item={item} onSet={(value) => onChange({ ...item, facts: { ...item.facts, [fact.key]: { value, by: "you" } } })} />
              ))}
            </div>
          )}
          <Textarea aria-label="Your note" placeholder="Your note" value={item.note ?? ""} onChange={(e) => onChange({ ...item, note: e.target.value })} />
        </div>
      )}
    </DetailPanel>
  );
}

interface SetupPanelProps {
  open: boolean;
  list: List;
  onClose: () => void;
  onChange: (next: List) => void;
  onAsk: (label: string) => void;
  onAway: () => void;
}

export function SetupPanel({ open, list, onClose, onChange, onAsk, onAway }: SetupPanelProps) {
  const [ask, setAsk] = useState("");
  const add = () => {
    if (!ask.trim()) return;
    onAsk(ask.trim());
    setAsk("");
  };
  return (
    <DetailPanel open={open} title="Set up this list" onClose={onClose} itemKey={`setup:${list.id}`} footer={<Button variant="outline" className={TAP} onClick={onAway}>Put this list away</Button>}>
      <div className="flex flex-col gap-5">
        <Input aria-label="Name" value={list.name} onChange={(e) => onChange({ ...list, name: e.target.value })} className={TAP} />
        <div>
          <h3 className="text-body font-medium text-ink">Facts it keeps</h3>
          <p className="mb-1 text-meta text-muted-foreground">{list.facts.length ? "Sazed picked these from the pages you saved." : "None yet. Save a link, or name one below."}</p>
          {list.facts.map((fact) => (
            <label key={fact.key} className="flex min-h-11 items-center gap-3 border-b border-line last:border-b-0 desk:min-h-9">
              <span className="min-w-0 flex-1 text-body text-ink">{fact.label}</span>
              <span className="text-caption text-muted-foreground tabular-nums">{fact.looking ? "Looking…" : held(list, fact)}</span>
              <Switch checked={!fact.off} onCheckedChange={(on) => onChange({ ...list, facts: list.facts.map((f) => (f.key === fact.key ? { ...f, off: !on } : f)) })} />
            </label>
          ))}
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <Input aria-label="Also keep" placeholder="Also keep, such as parking" value={ask} onChange={(e) => setAsk(e.target.value)} className={cn(TAP, "flex-1")} />
            <Button type="submit" variant="outline" disabled={!ask.trim()} className={TAP}>
              Add
            </Button>
          </form>
          <p className="mt-1.5 text-meta text-muted-foreground">Sazed looks for it in the pages it already has.</p>
        </div>
        {!ticks(list) && (
          <Fold title="Steps" summary={list.stages.length}>
            <div className="flex flex-col gap-2">
            {list.stages.map((stage, n) => (
              <Input key={n} aria-label={`Step ${n + 1}`} value={stage.name} onChange={(e) => onChange({ ...list, stages: list.stages.map((s, at) => (at === n ? { ...s, name: e.target.value } : s)) })} className={TAP} />
            ))}
            </div>
          </Fold>
        )}
      </div>
    </DetailPanel>
  );
}
