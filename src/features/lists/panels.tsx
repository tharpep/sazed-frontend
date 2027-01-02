import { useEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";

import { pasteWords, tryAgain, type Fact, type FactValue, type Item, type ItemChange, type List, type Step } from "@/api/lists";
import { errorText } from "@/api/homelab";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Fold, Note } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { typedValue } from "./apply";
import { held, isBlocked, kept, savedWords, say, siteOf, ticks, titleOf } from "./model";
import { loadLists } from "./store";
import { saveWords, useDraft, useUnsent } from "./useDraft";
import { PickList, Picture } from "./views";

const TAP = "h-11 desk:h-8";
const LONGEST_NOTE = 2000;

export const Problem = ({ text }: { text: string }) => (
  <p role="alert" className="text-meta text-destructive">
    {text}
  </p>
);

const FITS: Record<Fact["kind"], string> = { money: "Type a number.", number: "Type a number.", date: "Pick a day.", yes: "Type yes or no.", words: "" };

const typed = (fact: Fact, value: FactValue) => (fact.kind === "yes" ? (value ? "yes" : "no") : String(value));

function empty(fact: Fact, item: Item): string {
  if (item.looking.includes(fact.key)) return "Looking…";
  if (isBlocked(item)) return "Not read";
  return item.url && item.state !== "new" ? "The page doesn't say" : "Not filled in";
}

function FactLine({ name, fact, item, onSet }: { name: string; fact: Fact; item: Item; onSet: (value: FactValue | null) => Promise<boolean> }) {
  const has = item.facts[fact.key];
  const was = has ? typed(fact, has.value) : "";
  const [words, setWords] = useState<string | null>(null);
  const unsent = useUnsent((s) => s[name]);
  const draft = words ?? unsent ?? null;
  const [wrong, setWrong] = useState(false);
  const save = () => {
    if (draft === null) return;
    const value = draft.trim() === was ? undefined : typedValue(fact, draft);
    if (value === undefined && draft.trim() !== was) {
      setWrong(true);
      return;
    }
    setWords(null);
    setWrong(false);
    if (value === undefined || (value === null && has?.by !== "you")) useUnsent.setState({ [name]: undefined });
    else saveWords(name, draft, () => onSet(value));
  };
  const last = useRef(save);
  useEffect(() => {
    last.current = save;
  });
  useEffect(() => () => last.current(), []);
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 border-b border-line last:border-b-0 desk:min-h-9">
      <span className="w-28 shrink-0 text-meta text-muted-foreground">{fact.label}</span>
      {draft === null ? (
        <Button variant="ghost" aria-label={`Change ${fact.label.toLowerCase()}`} onClick={() => setWords(was)} className="h-auto min-h-11 min-w-0 flex-1 justify-between gap-2 px-2 font-normal whitespace-normal desk:min-h-8">
          <span className={cn("text-left text-body", has ? "text-ink" : "text-muted-foreground")}>{has ? say(fact, has.value) : empty(fact, item)}</span>
          <span className="flex shrink-0 items-center gap-2 text-caption text-muted-foreground">
            {has?.by === "you" && "yours"}
            <Pencil className="size-3.5" aria-hidden="true" />
          </span>
        </Button>
      ) : (
        <Input
          autoFocus={words !== null}
          type={fact.kind === "date" ? "date" : "text"}
          inputMode={fact.kind === "money" || fact.kind === "number" ? "decimal" : undefined}
          aria-label={fact.label}
          aria-invalid={wrong}
          value={draft}
          onChange={(e) => {
            setWords(e.target.value);
            setWrong(false);
          }}
          onBlur={save}
          onKeyDown={(e) => e.key === "Enter" && save()}
          className={cn(TAP, "min-w-0 flex-1")}
        />
      )}
      {wrong && (
        <p role="alert" className="w-full pb-1 pl-31 text-caption text-destructive">
          {FITS[fact.kind]}
        </p>
      )}
    </div>
  );
}

function Shut({ list, item }: { list: List; item: Item }) {
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState<"trying" | "reading" | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const gone = item.state === "gone";
  const run = async (what: "trying" | "reading", work: () => Promise<string | null>) => {
    setBusy(what);
    setSaid(null);
    try {
      setSaid(await work());
      await loadLists();
    } catch (err) {
      setSaid(`That didn't work. ${errorText(err)}`);
    }
    setBusy(null);
  };
  return (
    <div className="flex flex-col gap-2">
      <Note tone="warn" lead={gone ? "This page is gone." : "Sazed couldn't open this page."}>
        The link is saved. You can fill in what matters below.
      </Note>
      <Button
        variant="outline"
        disabled={busy !== null}
        className={cn(TAP, "self-start")}
        onClick={() => void run("trying", async () => ((await tryAgain(list.id, item.id)).state === "ok" ? null : "Still shut. Some sites let only people in."))}
      >
        {busy === "trying" ? "Trying…" : "Try again"}
      </Button>
      {said && (
        <p role="status" className="text-meta text-ink-2">
          {said}
        </p>
      )}
      <Fold title="Paste the page instead">
        <div className="flex flex-col gap-2">
          <p className="text-meta text-ink-2">Open the page, copy all of it, and paste it here. Sazed picks out the facts.</p>
          <Textarea aria-label="The page's words" value={words} onChange={(e) => setWords(e.target.value)} className="max-h-48" />
          <Button
            variant="outline"
            disabled={!words.trim() || busy !== null}
            className={cn(TAP, "self-start")}
            onClick={() =>
              void run("reading", async () => {
                await pasteWords(list.id, item.id, words.trim());
                return null;
              })
            }
          >
            {busy === "reading" ? "Saving…" : "Pick out the facts"}
          </Button>
        </div>
      </Fold>
    </div>
  );
}

function ItemBody({ list, item, onSet, onRemove }: { list: List; item: Item; onSet: (next: ItemChange) => Promise<boolean>; onRemove: () => void }) {
  const note = useDraft(`${list.id} ${item.id} note`, item.note ?? "", (text) => (text.length > LONGEST_NOTE ? Promise.resolve(false) : onSet({ note: text || null })));
  const step = list.steps[item.step];
  return (
    <div className="flex flex-col gap-4">
      {item.picture && <Picture item={item} wide className="h-44 w-full rounded-lg" />}
      <div role="group" aria-label="Where it stands" className="flex flex-wrap gap-1.5">
        {list.steps.map((s, n) => (
          <Button
            key={s.name}
            variant="outline"
            aria-pressed={n === item.step}
            className={cn(TAP, "font-normal aria-pressed:border-ink aria-pressed:bg-raised aria-pressed:font-medium")}
            onClick={() => n !== item.step && void onSet({ step: n })}
          >
            {s.name}
          </Button>
        ))}
      </div>
      {!ticks(list) && item.step > 0 && !step?.out && (
        <label className="-mt-1 flex items-center gap-3 text-meta text-muted-foreground">
          {step?.name} on
          <Input type="date" value={item.on ?? ""} onChange={(e) => void onSet({ on: e.target.value || null })} className={cn(TAP, "w-44")} />
        </label>
      )}
      {isBlocked(item) && <Shut list={list} item={item} />}
      {kept(list).length > 0 && (
        <div>
          {kept(list).map((fact) => (
            <FactLine key={fact.key} name={`${list.id} ${item.id} ${fact.key}`} fact={fact} item={item} onSet={(value) => onSet({ facts: { [fact.key]: value } })} />
          ))}
        </div>
      )}
      <Textarea aria-label="Your note" placeholder="Your note" value={note.value} onChange={(e) => note.set(e.target.value)} onBlur={note.keep} />
      {note.value.trim().length > LONGEST_NOTE && <Problem text="A note here holds 2,000 characters. This one isn't saved yet." />}
      <Button variant="ghost" className={cn(TAP, "-ml-2.5 self-start text-ink-2")} onClick={onRemove}>
        Take off the list
      </Button>
    </div>
  );
}

interface ItemPanelProps {
  list: List;
  lists: List[];
  item: Item | null;
  problem: string | null;
  onClose: () => void;
  onSet: (item: Item, next: ItemChange) => Promise<boolean>;
  onMove: (item: Item, to: string) => void;
  onRemove: (item: Item) => void;
}

export function ItemPanel({ list, lists, item, problem, onClose, onSet, onMove, onRemove }: ItemPanelProps) {
  const others = lists.filter((l) => l.id !== list.id && !l.away);
  const about = item && [siteOf(item), item.saved && `saved ${savedWords(item.saved, new Date())}`].filter(Boolean).join(" · ");
  return (
    <DetailPanel
      open={item !== null}
      title={item && titleOf(item)}
      description={about || undefined}
      onClose={onClose}
      itemKey={item?.id}
      aboveKeyboard
      footer={
        item &&
        (item.url || others.length > 0) && (
          <>
            {item.url && (
              <Button className={TAP} render={<a href={item.url} target="_blank" rel="noreferrer" />} nativeButton={false}>
                Open the page
              </Button>
            )}
            {others.length > 0 && <PickList label="Move to…" lists={others} onPick={(to) => onMove(item, to)} />}
          </>
        )
      }
    >
      {problem && <Problem text={problem} />}
      {item && <ItemBody key={item.id} list={list} item={item} onSet={(next) => onSet(item, next)} onRemove={() => onRemove(item)} />}
    </DetailPanel>
  );
}

function NameInput({ name, label, value, longest, onSave }: { name: string; label: string; value: string; longest: number; onSave: (text: string) => Promise<boolean> | undefined }) {
  const draft = useDraft(name, value, (text) => (text && onSave(text)) || Promise.resolve(true));
  return <Input aria-label={label} maxLength={longest} value={draft.value} onChange={(e) => draft.set(e.target.value)} onBlur={draft.keep} onKeyDown={(e) => e.key === "Enter" && draft.keep()} className={TAP} />;
}

interface SetupPanelProps {
  open: boolean;
  list: List;
  problem: string | null;
  onClose: () => void;
  onRename: (name: string) => Promise<boolean>;
  onSteps: (steps: Step[]) => Promise<boolean>;
  onKeep: (key: string, on: boolean) => void;
  onAsk: (label: string) => Promise<boolean>;
  onAway: () => void;
  onNote: () => void;
}

export function SetupPanel({ open, list, problem, onClose, onRename, onSteps, onKeep, onAsk, onAway, onNote }: SetupPanelProps) {
  const [ask, setAsk] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const add = async () => {
    const label = ask.trim();
    if (!label || asking) return;
    setAsking(label);
    if (await onAsk(label)) setAsk("");
    setAsking(null);
  };
  const rename = (at: number, name: string) => {
    const taken = list.steps.some((s, n) => n !== at && s.name.toLowerCase() === name.toLowerCase());
    return taken ? undefined : onSteps(list.steps.map((s, n) => (n === at ? { ...s, name } : s)));
  };
  return (
    <DetailPanel
      open={open}
      title="Set up this list"
      onClose={onClose}
      itemKey={`setup:${list.id}`}
      aboveKeyboard
      footer={
        <>
          <Button variant="outline" className={TAP} onClick={onAway}>
            Put this list away
          </Button>
          <Button variant="ghost" className={TAP} onClick={onNote}>
            Open the note
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <NameInput name={`${list.id} name`} label="Name" longest={120} value={list.name} onSave={onRename} />
        {problem && <Problem text={problem} />}
        <div>
          <h3 className="text-body font-medium text-ink">Facts it keeps</h3>
          <p className="mb-1 text-meta text-muted-foreground">{list.facts.length ? "Turn off the ones you don't compare on." : "None yet. Save two links, or name one below."}</p>
          {list.facts.map((fact) => (
            <label key={fact.key} className="flex min-h-11 items-center gap-3 border-b border-line last:border-b-0 desk:min-h-9">
              <span className="min-w-0 flex-1 text-body text-ink">{fact.label}</span>
              <span className="text-caption text-muted-foreground tabular-nums">{list.items.some((i) => i.looking.includes(fact.key)) ? "Looking…" : held(list, fact)}</span>
              <Switch checked={!fact.off} onCheckedChange={(on) => onKeep(fact.key, on)} />
            </label>
          ))}
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void add();
            }}
          >
            <Input aria-label="Also keep" placeholder="Also keep, such as parking" maxLength={40} value={ask} onChange={(e) => setAsk(e.target.value)} className={cn(TAP, "flex-1")} />
            <Button type="submit" variant="outline" disabled={!ask.trim() || asking !== null} className={TAP}>
              {asking ? "Adding…" : "Add"}
            </Button>
          </form>
          <p className="mt-1.5 text-meta text-muted-foreground">Sazed looks for it in the pages it already has.</p>
        </div>
        {!ticks(list) && (
          <Fold title="Steps" summary={list.steps.length}>
            <div className="flex flex-col gap-2">
              {list.steps.map((step, n) => (
                <NameInput key={n} name={`${list.id} step ${n}`} label={`Step ${n + 1}`} longest={30} value={step.name} onSave={(name) => rename(n, name)} />
              ))}
            </div>
          </Fold>
        )}
      </div>
    </DetailPanel>
  );
}
