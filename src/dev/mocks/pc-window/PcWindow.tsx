import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { BookOpen, Check, Copy, CornerDownLeft, Gamepad2, Hammer, History, LoaderCircle, MonitorCheck, Pin, Volume1, VolumeX, Pause, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toneDot } from "@/components/system";
import { cn } from "@/lib/utils";
import { InfoCard } from "@/widgets/InfoCard";

import { FINDINGS, ROUTINES, WORST, type Finding, type Routine, type State } from "./data";

const ICONS = { pc: MonitorCheck, game: Gamepad2, study: BookOpen, build: Hammer, recap: History };

interface Props {
  state: State;
  from: State;
  note: string;
  setNote: (note: string) => void;
  go: (next: State) => void;
}

function Key({ children }: { children: ReactNode }) {
  return <kbd className="rounded-[5px] border border-line bg-raised px-1.5 py-px font-sans text-caption text-ink-2">{children}</kbd>;
}

function Main({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Button data-main onClick={onClick ?? (() => setPressed(true))}>
      {pressed ? "Not part of this mockup" : children} <CornerDownLeft aria-hidden="true" className="opacity-70" />
    </Button>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="sticky -bottom-4 -mx-4 -mb-4 flex flex-wrap gap-2 bg-bg px-4 pt-1 pb-4">{children}</div>;
}

function Ask({ value, onChange, onEnter, onMove, placeholder, slim }: { value: string; onChange: (v: string) => void; onEnter: () => void; onMove?: (by: number) => void; placeholder: string; slim?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.repeat) onEnter();
    const on = e.key === "ArrowDown" || (e.key === "ArrowRight" && !value);
    const back = e.key === "ArrowUp" || (e.key === "ArrowLeft" && !value);
    if (on || back) {
      e.preventDefault();
      onMove?.(on ? 1 : -1);
    }
  };
  return (
    <div className={cn("flex items-center gap-3 px-4", slim ? "h-11" : "h-14")}>
      <Input
        ref={ref}
        aria-label={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={keys}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 border-0 bg-transparent px-0 text-title md:text-title shadow-none focus-visible:ring-0 dark:bg-transparent"
      />
    </div>
  );
}

function RoutineRow({ routine, off, selected, onRun }: { routine: Routine; off?: boolean; selected?: boolean; onRun: () => void }) {
  const Icon = ICONS[routine.icon];
  return (
    <Button
      variant="ghost"
      disabled={off}
      onClick={onRun}
      className={cn(
        "h-11 w-full justify-start gap-3 rounded-lg px-3 text-left text-ink",
        selected && "bg-raised"
      )}
    >
      <Icon aria-hidden="true" className="size-4 flex-none text-ink-2" />
      <span className="text-body font-medium">{routine.name}</span>
      <span className="min-w-0 flex-1 truncate text-meta font-normal text-muted-foreground">{off ? "Needs Sazed" : routine.does}</span>
      {selected && (
        <Key>
          <CornerDownLeft aria-label="Enter" className="inline size-3" />
        </Key>
      )}
    </Button>
  );
}

function RoutineTiles({ offline, selected, onRun }: { offline?: boolean; selected: number; onRun: (r: Routine) => void }) {
  return (
    <div className="flex flex-wrap gap-2 px-4 pb-4">
      {ROUTINES.map((r, i) => {
        const Icon = ICONS[r.icon];
        const off = offline && r.needsSazed;
        return (
          <Button
            key={r.id}
            variant="outline"
            disabled={off}
            title={off ? "Needs Sazed" : r.does}
            onClick={() => onRun(r)}
            className={cn("h-11 gap-2 rounded-lg px-3 font-normal", i === selected && "bg-raised")}
          >
            <Icon aria-hidden="true" className="size-4 text-ink-2" />
            {r.name}
          </Button>
        );
      })}
    </div>
  );
}

function Said({ children }: { children: ReactNode }) {
  return <p className="text-meta [overflow-wrap:anywhere] text-muted-foreground">{children}</p>;
}

function Head({ children }: { children: ReactNode }) {
  return <p className="text-title font-semibold text-ink">{children}</p>;
}

function Step({ done, children }: { done?: boolean; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 text-body text-ink-2">
      {done ? <Check aria-label="Done" className="size-4 text-ok" /> : <LoaderCircle aria-label="Working" className="size-4 text-primary motion-safe:animate-spin" />}
      {children}
    </li>
  );
}

function Findings({ items }: { items: Finding[] }) {
  return (
    <ul className="divide-y divide-line rounded-[10px] border border-line bg-surface">
      {items.map((f) => (
        <li key={f.title} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 px-3.5 py-3">
          <span aria-hidden="true" className={cn("mt-1.5 size-2 rounded-full", toneDot[f.tone])} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="text-body font-medium [overflow-wrap:anywhere] text-ink">{f.title}</span>
              {f.figure && <span className="font-mono text-caption tabular-nums text-ink-2">{f.figure}</span>}
            </div>
            {f.means && <p className="text-meta text-ink-2">{f.means}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Body({ state, go, note }: Pick<Props, "state" | "go" | "note">) {
  const [copied, setCopied] = useState(false);
  const command = 'Get-ChildItem "$HOME\\Downloads" -Force | Remove-Item -Recurse -Force';
  if (state === "answering")
    return (
      <>
        <Said>Check my PC</Said>
        <div role="status">
          <ul className="space-y-2">
            <Step done>Read crashes, drives and security</Step>
            <Step done>Sorted what matters</Step>
            <Step>Putting it in plain words</Step>
          </ul>
        </div>
        <div>
          <Button variant="outline" onClick={() => go("empty")}>
            Stop
          </Button>
        </div>
      </>
    );
  if (state === "health" || state === "worst") {
    const items = state === "worst" ? WORST : FINDINGS;
    return (
      <>
        <Said>{state === "worst" ? "is there anything wrong with my computer because it has been really slow since the last time I updated everything and I can't tell why" : "Check my PC"}</Said>
        <Head>{state === "worst" ? "Antivirus is off. Fix that first, then look at the slowness" : "2 things to fix, 1 to look at"}</Head>
        <Findings items={items} />
        {state !== "worst" && <p className="text-meta text-ink-2">Antivirus and the firewall are on.</p>}
        <Actions>
          <Main>{state === "worst" ? "Open Windows Security" : "Show me how to stop the crashing"}</Main>
          <Button variant="outline" onClick={() => go("kept")}>
            <Pin /> Keep in the corner
          </Button>
        </Actions>
      </>
    );
  }
  if (state === "widget")
    return (
      <>
        <Said>what's filling up drive C?</Said>
        <Head>Games take more than half of it</Head>
        <InfoCard
          title="Drive C"
          subtitle="471 of 512 GB used"
          stats={[
            { label: "Games", value: "268 GB", value_num: 268, max: 512 },
            { label: "Windows and apps", value: "141 GB", value_num: 141, max: 512 },
            { label: "Downloads", value: "38 GB", value_num: 38, max: 512 },
            { label: "Other", value: "24 GB", value_num: 24, max: 512 },
          ]}
          rows={[
            { label: "Stellar Drift, last played in August", value: "97 GB" },
            { label: "Downloads older than 90 days", value: "31 GB" },
          ]}
        />
        <Actions>
          <Main>Open installed apps</Main>
          <Button variant="outline" onClick={() => go("kept")}>
            <Pin /> Keep in the corner
          </Button>
        </Actions>
      </>
    );
  if (state === "recap")
    return (
      <>
        <Said>Where was I?</Said>
        <Head>Halfway through the PC window mockups</Head>
        <p className="text-body text-ink-2">Yesterday you picked the plan for one Sazed app on this PC. The health check is being built, and the next choice is how this window looks.</p>
        <Actions>
          <Main>Open the plan</Main>
          <Button variant="outline">Open my notes</Button>
        </Actions>
      </>
    );
  if (state === "routine")
    return (
      <>
        <Said>Study</Said>
        <ul className="space-y-2">
          <Step done>Opened your notes</Step>
          <Step done>Opened the browser on your class page</Step>
        </ul>
        <Head>How long do you want to study?</Head>
        <Actions>
          <Main onClick={() => go("empty")}>50 minutes</Main>
          <Button variant="outline" onClick={() => go("empty")}>
            25 minutes
          </Button>
          <Button variant="ghost" onClick={() => go("empty")}>
            No timer
          </Button>
        </Actions>
      </>
    );
  if (state === "asking")
    return (
      <>
        <Said>write down that the handheld test should use the small model first</Said>
        <Head>Save this to your notes?</Head>
        <div className="rounded-[10px] border border-line bg-surface px-3.5 py-3">
          <p className="text-caption text-muted-foreground">New note in Inbox</p>
          <p className="text-body text-ink">{note}</p>
        </div>
        <Actions>
          <Main onClick={() => go("empty")}>Save note</Main>
          <Button variant="outline" onClick={() => go("empty")}>
            Don't save
          </Button>
        </Actions>
      </>
    );
  if (state === "handover")
    return (
      <>
        <Said>clear out my downloads folder</Said>
        <Head>You run this one</Head>
        <p className="text-body text-ink-2">It deletes all 214 files in Downloads, 38 GB, hidden ones too. They skip the Recycle Bin, so I never run it for you.</p>
        <div className="rounded-[10px] border border-line bg-surface px-3.5 py-3 text-ink">
          <p className="text-caption text-muted-foreground">Paste into PowerShell</p>
          <p className="font-mono text-meta [overflow-wrap:anywhere]">{command}</p>
        </div>
        <p className="text-body text-ink-2">Or I can move the 86 files older than 90 days to the Recycle Bin. That is 31 GB, and you can put them back.</p>
        <Actions>
          <Main>Move the 86 old files</Main>
          <Button
            variant="outline"
            onClick={() => {
              void navigator.clipboard?.writeText(command).then(() => setCopied(true), () => setCopied(false));
            }}
          >
            {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy command"}
          </Button>
        </Actions>
      </>
    );
  if (state === "offline")
    return (
      <>
        <Said>what did I decide about the handheld?</Said>
        <Head>I can't reach Sazed, so I can't read your notes</Head>
        <p className="text-body text-ink-2">Opening things, checking this PC and answers from the local model still work.</p>
        <Actions>
          <Main onClick={() => go("recap")}>Try again</Main>
        </Actions>
      </>
    );
  if (state === "failed")
    return (
      <>
        <Said>Check my PC</Said>
        <Head>2 things to fix, 1 to look at</Head>
        <p className="text-body text-ink-2">The local model didn't start, so these are the facts without an explanation.</p>
        <Findings items={FINDINGS.map((f) => ({ ...f, means: "" }))} />
        <Actions>
          <Main>Show me how to stop the crashing</Main>
          <Button variant="outline" onClick={() => go("answering")}>
            Explain them
          </Button>
        </Actions>
      </>
    );
  return null;
}

const SOURCE: Partial<Record<State, string>> = {
  answering: "Working on this PC",
  health: "Answered on this PC",
  widget: "Answered on this PC",
  recap: "Answered by Sazed, from your notes",
  routine: "Runs on this PC. Step 3 of 4",
  worst: "Answered on this PC",
  asking: "Written on this PC. Saves to Sazed",
  handover: "Written on this PC. Nothing was run",
  offline: "Sazed can't be reached. This PC still works",
  failed: "Checked on this PC. Sazed still works",
};

const MIDWAY: State[] = ["answering", "routine", "asking"];

const LEFT: Partial<Record<State, { name: string; where: string; goes: State }>> = {
  routine: { name: "Back to Study", where: "Waiting for you at step 3 of 4", goes: "routine" },
  asking: { name: "Back to your note", where: "Not saved yet", goes: "asking" },
  answering: { name: "Back to Check my PC", where: "Done. 2 things to fix", goes: "health" },
};

const PLACEHOLDER: Partial<Record<State, string>> = { routine: "Or type a length", asking: "Or change the note" };

function Foot({ away, state, next, close }: { away: boolean; state: State; next?: Routine; close: () => void }) {
  return (
    <div className="flex h-10 flex-none items-center gap-3 border-t border-line px-4 text-caption text-muted-foreground">
      {next ? (
        <span className="flex min-w-0 items-center gap-2">
          <Key>
            <CornerDownLeft aria-label="Enter" className="inline size-3" />
          </Key>
          <span className="truncate">
            <span className="text-ink-2">{next.name}.</span> {next.does}
          </span>
          {away && <span className="flex-none text-warn">Sazed can't be reached</span>}
        </span>
      ) : (
        <span className={cn((away || state === "offline") && "text-warn")}>{(away && SOURCE.offline) || (SOURCE[state] ?? "This PC and Sazed are ready")}</span>
      )}
      <Button variant="ghost" size="sm" onClick={close} className="-mr-2 ml-auto text-caption text-muted-foreground">
        {MIDWAY.includes(state) ? "Hide" : "Close"} <Key>Esc</Key>
      </Button>
    </div>
  );
}

const QUICK = [
  { name: "Game volume down", icon: Volume1, done: "Game volume 40%" },
  { name: "Mute everything", icon: VolumeX, done: "Everything is muted" },
  { name: "Pause music", icon: Pause, done: "Music paused" },
];

function GameStrip({ close }: { close: () => void }) {
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const [done, setDone] = useState("");
  const hits = QUICK.filter((q) => q.name.toLowerCase().includes(text.toLowerCase()));
  return (
    <section aria-label="Sazed" className="dark w-full max-w-[560px] overflow-hidden rounded-xl border border-line bg-bg text-ink shadow-floating">
      <Ask slim value={text} onChange={(v) => (setText(v), setAt(0))} onMove={(by) => hits.length && setAt((n) => (n + by + hits.length) % hits.length)} onEnter={() => hits[at] && setDone(hits[at].done)} placeholder="Volume, music or mute" />
      <div className="flex flex-wrap items-center gap-1 border-t border-line p-2">
        {hits.map(({ name, icon: Icon, done: result }, i) => (
          <Button key={name} variant="ghost" className={cn("h-10", i === at && "bg-raised text-ink")} onClick={() => setDone(result)}>
            <Icon /> {name}
          </Button>
        ))}
        {hits.length === 0 && <span className="px-2 py-2.5 text-meta text-muted-foreground">Questions wait until you stop playing</span>}
      </div>
      <div className="flex h-10 items-center border-t border-line px-4 text-caption text-muted-foreground">
        <span role="status" className={cn(done && "text-ink")}>{done || "No AI runs while you play"}</span>
        <Button variant="ghost" size="sm" onClick={close} className="-mr-2 ml-auto text-caption text-muted-foreground">
          Close <Key>Esc</Key>
        </Button>
      </div>
    </section>
  );
}

function CornerCard({ from, title, children, onClose, actions }: { from: string; title: string; children: ReactNode; onClose: () => void; actions: ReactNode }) {
  return (
    <section aria-label={title} className="w-full max-w-[360px] rounded-xl border border-line bg-bg shadow-floating">
      <div className="flex items-start gap-2 pl-4">
        <div className="pt-3 pb-1.5">
          <p className="text-caption text-muted-foreground">{from}</p>
          <p className="text-body font-medium text-ink">{title}</p>
        </div>
        <Button variant="ghost" aria-label="Close" onClick={onClose} className="ml-auto size-11">
          <X />
        </Button>
      </div>
      <div className="px-4 pb-3">{children}</div>
      <div className="flex flex-wrap gap-1 border-t border-line p-2">{actions}</div>
    </section>
  );
}

function Kept({ go }: { go: (s: State) => void }) {
  return (
    <CornerCard from="Checked at 2:14 pm" title="2 things to fix" onClose={() => go("empty")} actions={<Button variant="ghost" onClick={() => go("health")}>Open again</Button>}>
      <ul className="space-y-1.5">
        {FINDINGS.slice(0, 2).map((f) => (
          <li key={f.title} className="flex items-baseline gap-2.5 text-meta text-ink-2">
            <span aria-hidden="true" className={cn("size-2 flex-none rounded-full", toneDot[f.tone])} />
            {f.title}
          </li>
        ))}
        <li className="pl-[18px] text-meta text-muted-foreground">1 more to look at</li>
      </ul>
    </CornerCard>
  );
}

function Alert({ go }: { go: (s: State) => void }) {
  const [off, setOff] = useState(false);
  if (off)
    return (
      <CornerCard from="Sazed, on this PC" title="Antivirus alerts are off" onClose={() => go("empty")} actions={<Button variant="ghost" onClick={() => setOff(false)}>Undo</Button>}>
        <p className="text-meta text-ink-2">Antivirus itself is still off.</p>
      </CornerCard>
    );
  return (
    <CornerCard
      from="Sazed, on this PC"
      title="Antivirus is off"
      onClose={() => go("empty")}
      actions={
        <>
          <Button>Open Windows Security</Button>
          <Button variant="ghost" onClick={() => setOff(true)}>
            Turn off antivirus alerts
          </Button>
        </>
      }
    >
      <p className="text-meta text-ink-2">It turned off at 2:14 pm. Nothing is checking new files.</p>
    </CornerCard>
  );
}

export function PcWindow({ state, from, note, setNote, go }: Props) {
  const [text, setText] = useState(state === "typing" ? "ga" : "");
  const box = useRef<HTMLElement>(null);
  const away = state === "away";
  const [at, setAt] = useState(0);
  const run = (r: Routine) => go(r.goes);
  const close = useCallback(() => go(MIDWAY.includes(state) ? "waiting" : "empty"), [go, state]);
  useEffect(() => {
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [close]);
  const find = (v: string) => ROUTINES.filter((r) => v && r.name.toLowerCase().includes(v.toLowerCase()));
  const hits = find(text);
  const replying = state === "routine" || state === "asking";
  const typing = text.length > 0 && !replying;
  const body = <Body state={state} go={go} note={note} />;
  const answering = !["empty", "away", "waiting", "typing", "kept", "game", "alert"].includes(state);

  useEffect(() => {
    if (state !== "answering") return;
    const t = setTimeout(() => go("health"), new URLSearchParams(window.location.search).has("hold") ? 1e8 : 2600);
    return () => clearTimeout(t);
  }, [state, go]);

  if (state === "game") return <GameStrip close={close} />;
  if (state === "alert") return <Alert go={go} />;
  if (state === "kept") return <Kept go={go} />;

  const matches = (
    <div className="space-y-0.5 border-t border-line p-2">
      {hits.map((r, i) => (
        <RoutineRow key={r.id} routine={r} off={away && r.needsSazed} selected={i === at} onRun={() => run(r)} />
      ))}
      {["Ask here", "Ask Sazed"].map((name, i) => (
        <Button
          key={name}
          variant="ghost"
          disabled={away && i === 1}
          onClick={() => go(i === 0 ? "widget" : "recap")}
          className={cn("h-11 w-full justify-start gap-3 rounded-lg px-3 text-left text-ink", hits.length + i === at && "bg-raised")}
        >
          <span className="font-medium">{name}</span>
          <span className="min-w-0 truncate text-meta font-normal text-muted-foreground">{i === 0 ? "Stays on this PC" : away ? "Can't be reached" : "Knows your notes and calendar"}</span>
        </Button>
      ))}
    </div>
  );
  const type = (v: string) => {
    const found = find(v);
    const first = found.findIndex((r) => !(away && r.needsSazed));
    setText(v);
    setAt(first < 0 ? found.length : first);
  };
  const lead = state === "waiting" ? 1 : 0;
  const rows = typing ? hits.length + 2 : answering ? 0 : ROUTINES.length + lead;
  const move = (by: number) => rows && setAt((n) => (n + by + rows) % rows);
  const left = LEFT[from] ?? LEFT.routine!;
  const waiting = state === "waiting" && (
    <Button variant="ghost" onClick={() => go(left.goes)} className={cn("h-11 w-full justify-start gap-3 rounded-lg px-3 text-left text-ink", at === 0 && "bg-raised")}>
      <History className="text-ink-2" /> {left.name}
      <span className="min-w-0 flex-1 truncate text-meta font-normal text-muted-foreground">{left.where}</span>
      {at === 0 && (
        <Key>
          <CornerDownLeft aria-label="Enter" className="inline size-3" />
        </Key>
      )}
    </Button>
  );
  const placeholder = PLACEHOLDER[state] ?? (answering ? "Ask a follow-up" : "Ask, or open something");
  const submit = () => {
    if (replying && text) {
      if (state === "routine") return go("empty");
      setNote(text);
      return setText("");
    }
    if (!typing) {
      if (answering) return box.current?.querySelector<HTMLButtonElement>("[data-main]")?.click();
      if (lead && at === 0) return go(left.goes);
      const routine = ROUTINES[at - lead];
      return away && routine.needsSazed ? undefined : run(routine);
    }
    const hit = hits[at];
    if (hit) return away && hit.needsSazed ? undefined : run(hit);
    if (at === hits.length) return go("widget");
    return away ? undefined : go("recap");
  };

  return (
    <section ref={box} aria-label="Sazed" className="flex max-h-full w-full max-w-[640px] flex-col overflow-hidden rounded-xl border border-line bg-bg shadow-floating">
      <div className="flex-none">
        <Ask value={text} onChange={type} onMove={move} onEnter={submit} placeholder={placeholder} />
      </div>
      {typing
        ? matches
        : answering
          ? <div className="flex min-h-0 flex-col gap-4 overflow-y-auto border-t border-line p-4">{body}</div>
          : (
              <>
                {waiting && <div className="px-2 pb-2">{waiting}</div>}
                <RoutineTiles offline={away} selected={at - lead} onRun={run} />
              </>
            )}
      <Foot away={away} state={state} next={typing || answering ? undefined : ROUTINES[at - lead]} close={close} />
    </section>
  );
}
