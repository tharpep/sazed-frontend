import { useState } from "react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { Note } from "@/components/system";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { held, kept, say, ticks, type Fact, type FactValue, type Item, type List } from "./model";
import { Picture } from "./views";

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
          <span className={cn("text-left text-body", has ? "text-ink" : "text-muted-foreground")}>{has ? say(fact, has.value) : fact.looking ? "Looking…" : "The page doesn't say"}</span>
          {has?.by === "you" && <span className="text-caption text-muted-foreground">you typed this</span>}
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
  onRead: (words: string) => void;
}

export function ItemPanel({ list, lists, item, onClose, onChange, onMove, onRead }: ItemPanelProps) {
  const [words, setWords] = useState("");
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
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" className={TAP} />}>Move to…</DropdownMenuTrigger>
              <DropdownMenuContent className="w-56">
                {lists.filter((l) => l.id !== list.id).map((l) => (
                  <DropdownMenuItem key={l.id} className="min-h-11 desk:min-h-8" onClick={() => onMove(l.id)}>
                    {l.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )
      }
    >
      {item && (
        <div className="flex flex-col gap-4">
          {item.picture && <Picture item={item} className="h-44 w-full rounded-lg" />}
          <div role="group" aria-label="Where it stands" className="flex flex-wrap gap-1.5">
            {list.stages.map((stage, n) => (
              <Button key={stage.name} variant={n === item.stage ? "default" : "outline"} aria-pressed={n === item.stage} className={TAP} onClick={() => onChange({ ...item, stage: n })}>
                {stage.name}
              </Button>
            ))}
          </div>
          {item.blocked && (
            <div className="flex flex-col gap-2">
              <Note tone="warn" lead="The page wouldn't open for Sazed.">
                The link is safe here. Copy the page's words and paste them, and Sazed fills in the rest.
              </Note>
              <Textarea aria-label="Paste the page's words" placeholder="Paste the page's words" value={words} onChange={(e) => setWords(e.target.value)} />
              <Button variant="outline" disabled={!words.trim()} className={cn(TAP, "self-start")} onClick={() => onRead(words)}>
                Read this
              </Button>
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
          <div className="flex flex-col gap-2">
            <h3 className="text-body font-medium text-ink">Where things stand</h3>
            {list.stages.map((stage, n) => (
              <Input key={n} aria-label={`Step ${n + 1}`} value={stage.name} onChange={(e) => onChange({ ...list, stages: list.stages.map((s, at) => (at === n ? { ...s, name: e.target.value } : s)) })} className={TAP} />
            ))}
          </div>
        )}
      </div>
    </DetailPanel>
  );
}
