import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type Ref } from "react";
import { ChevronRight, CornerDownLeft, History, LoaderCircle, MessageCircle, MonitorCheck, Play, RotateCw } from "lucide-react";

import { toneDot } from "@/components/system/tone";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import type { Ask, Finding, Turn, View, Work } from "./bridge";
import { Talk } from "./Talk";
import { answering, answerNews, headline, SAZED } from "./words";

const ICONS: Record<string, typeof Play> = { health: MonitorCheck };
const LONGEST = 4000;
const ROW = "h-11 w-full justify-start gap-3 rounded-lg px-3 text-left text-ink";

function Key({ children }: { children: ReactNode }) {
  return <kbd className="rounded-[5px] border border-line bg-raised px-1.5 py-px font-sans text-caption text-ink-2">{children}</kbd>;
}

function Enter() {
  return (
    <Key>
      <CornerDownLeft aria-label="Enter" className="inline size-3" />
    </Key>
  );
}

const moved = (pick: () => void) => (e: MouseEvent) => (e.movementX || e.movementY) && pick();

interface Pickable {
  on: boolean;
  pick: () => void;
}

function Row({ icon: Icon, name, says, on, pick, run }: Pickable & { icon: typeof Play; name: string; says: string; run: () => void }) {
  return (
    <Button variant="ghost" onClick={run} onMouseMove={moved(pick)} onFocus={pick} className={cn(ROW, on ? "bg-raised" : "hover:bg-transparent")}>
      <Icon aria-hidden="true" className="size-4 flex-none text-ink-2" />
      <span className="max-w-[75%] truncate font-medium">{name}</span>
      <span className="min-w-0 flex-1 truncate text-meta font-normal text-muted-foreground">{says}</span>
      {on && <Enter />}
    </Button>
  );
}

function FindingRow({ finding, on, pick, open, toggle }: Pickable & { finding: Finding; open: boolean; toggle: () => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const settled = useRef(false);
  useEffect(() => {
    if (on && settled.current) ref.current?.scrollIntoView({ block: "nearest" });
    settled.current = true;
  }, [on, open]);
  return (
    <li ref={ref} className="p-1">
      <Button
        variant="ghost"
        aria-expanded={open}
        onClick={toggle}
        onMouseMove={moved(pick)}
        onFocus={pick}
        className={cn("grid h-auto w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 rounded-lg px-2.5 py-2 text-left whitespace-normal", on ? "bg-raised aria-expanded:bg-raised" : "hover:bg-transparent aria-expanded:bg-transparent")}
      >
        <span aria-hidden="true" className={cn("mt-1.5 size-2 rounded-full", toneDot[finding.level === "fix" ? "err" : "warn"])} />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          <span className="block text-ink">
            <span className="sr-only">{finding.level === "fix" ? "To fix: " : "To look at: "}</span>
            {finding.title}
          </span>
          <span className="block text-meta font-normal text-ink-2">{finding.next}</span>
          {open && (
            <span className="mt-1.5 block text-meta font-normal text-ink-2">
              {finding.means} {finding.detail}
            </span>
          )}
        </span>
        <ChevronRight aria-hidden="true" className={cn("mt-0.5 text-muted-foreground", open && "rotate-90")} />
      </Button>
    </li>
  );
}

function Answer({ work, name, at, pick, opened, toggle, again, stop }: { work: Work; name: string; at: number; pick: (row: number) => void; opened: string[]; toggle: (id: string) => void; again: () => void; stop: () => void }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <p className="text-meta text-muted-foreground">{name}</p>
      {work.state === "running" && (
        <>
          <p className="flex items-center gap-2.5 text-body text-ink-2">
            <LoaderCircle aria-hidden="true" className="size-4 text-primary motion-safe:animate-spin" />
            Reading crashes, drives and security
          </p>
          <div>
            <Button variant="outline" onClick={stop}>
              Stop
            </Button>
          </div>
        </>
      )}
      {work.state === "failed" && (
        <>
          <p className="text-title font-semibold text-ink">
            The check didn't finish
          </p>
          <p className="text-body [overflow-wrap:anywhere] text-ink-2">{work.why}</p>
          <div>
            <Button onClick={again}>
              Try again <CornerDownLeft aria-hidden="true" className="opacity-70" />
            </Button>
          </div>
        </>
      )}
      {work.state === "done" && (
        <>
          <p className="text-title font-semibold text-ink">
            {headline(work.report)}
          </p>
          {work.report.unchecked.length > 0 && (
            <div className="text-meta [overflow-wrap:anywhere] text-warn">
              {work.report.unchecked.map((u) => (
                <p key={u.check}>
                  Couldn't check {u.check}: {u.reason}
                </p>
              ))}
            </div>
          )}
          {work.report.findings.length > 0 && (
            <ul className="divide-y divide-line rounded-[10px] border border-line bg-surface">
              {work.report.findings.map((f, i) => (
                <FindingRow key={f.id} finding={f} on={i === at} pick={() => pick(i)} open={opened.includes(f.id)} toggle={() => toggle(f.id)} />
              ))}
            </ul>
          )}
          {work.report.passed.length > 0 && <p className="text-meta text-muted-foreground">{work.report.passed.map((p) => `${p}.`).join(" ")}</p>}
          <div>
            <Button variant="outline" onClick={again}>
              <RotateCw /> Check again
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function news(work: Work): string {
  if (work.state === "running") return "Checking";
  return work.state === "failed" ? "The check didn't finish" : headline(work.report);
}

function back(work: Work): string {
  if (work.state === "running") return "Still checking";
  if (work.state === "failed") return "Didn't finish";
  return `${headline(work.report)}. Checked ${work.at}`;
}

interface Props {
  view: View;
  ask: (message: Ask) => void;
  input?: Ref<HTMLInputElement>;
  onWork?: boolean;
}

export function Bar({ view, ask, input, onWork = false }: Props) {
  const { routines, sazed, work } = view;
  const [text, setText] = useState("");
  const [at, setAt] = useState(0);
  const [reading, setReading] = useState<"work" | "talk" | null>(onWork ? (view.talk.length ? "talk" : "work") : null);
  const [sent, setSent] = useState<{ before: Turn[]; kept: Turn[]; text: string } | null>(null);
  const held = useRef(false);
  const [opened, setOpened] = useState<string[]>([]);
  const frame = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);

  const query = text.trim().toLowerCase();
  const answer = reading === "work" && !query ? work : null;
  const sending = sent && sent.before === view.talk;
  const talk = sending ? [...sent.kept, { asked: sent.text, said: "", state: "thinking" as const, why: "" }] : view.talk;
  const last = talk[talk.length - 1];
  const turn = reading === "talk" ? last : undefined;
  const nameOf = (id: string) => routines.find((r) => r.id === id)?.name ?? "";
  const open = (what: typeof reading) => {
    setText("");
    setAt(0);
    setReading(what);
  };
  const start = (id: string) => {
    open("work");
    setOpened([]);
    if (!(work?.state === "running" && work.id === id)) ask({ do: "run", id });
  };
  const tooLong = text.trim().length > LONGEST;
  const question = (text: string, more: boolean) => {
    if (text.length > LONGEST) return;
    setSent({ before: view.talk, kept: more ? talk.filter((t) => t !== last || t.state !== "failed") : [], text });
    open("talk");
    ask({ do: "ask", text, more });
  };
  const choices: { key: string; icon: typeof Play; name: string; says: string; run: () => void }[] = [];
  if (!query) {
    if (last) choices.push({ key: "talk", icon: History, name: `Back to "${last.asked}"`, says: answerNews(last), run: () => open("talk") });
    if (work) choices.push({ key: "work", icon: History, name: `Back to ${nameOf(work.id)}`, says: back(work), run: () => open("work") });
  }
  for (const r of routines) {
    if (r.name.toLowerCase().includes(query)) choices.push({ key: r.id, icon: ICONS[r.id] ?? Play, name: r.name, says: r.does, run: () => start(r.id) });
  }
  if (query) choices.push({ key: "ask", icon: MessageCircle, name: "Ask here", says: last ? "Starts a new chat on this PC" : "Stays on this PC", run: () => question(text.trim(), false) });
  const findings = answer?.state === "done" ? answer.report.findings : [];
  const rows = turn ? 0 : answer ? findings.length : choices.length;
  const picked = Math.min(at, Math.max(rows - 1, 0));
  const toggle = (id: string) => {
    setAt(findings.findIndex((f) => f.id === id));
    setOpened((ids) => (ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]));
  };

  const submit = () => {
    if (turn) {
      if (answering(turn)) return;
      if (query) return question(text.trim(), true);
      return turn.state === "failed" ? question(turn.asked, true) : undefined;
    }
    if (answer?.state === "failed") return start(answer.id);
    if (answer) return findings[picked] && toggle(findings[picked].id);
    choices[picked]?.run();
  };
  const field = () => frame.current?.querySelector("input");
  const keys = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    if (e.key === "Escape") return ask({ do: "hide" });
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    const presses = (e.key === "Enter" || e.key === " ") && (e.target as Element).closest?.("button");
    if (presses || !(by || e.key === "Enter" || e.key.length === 1)) return;
    field()?.focus();
    if (e.key === "Enter" && !e.repeat) submit();
    if (!by) return;
    e.preventDefault();
    if (turn) {
      held.current = true;
      content.current?.parentElement?.scrollBy({ top: by * 60 });
    }
    if (rows) setAt((picked + by + rows) % rows);
  };
  useEffect(() => {
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  const told = useRef(0);
  const measure = () => {
    const scroll = content.current?.parentElement;
    if (!frame.current || !content.current || !scroll) return;
    const around = ([...frame.current.children] as HTMLElement[]).filter((c) => c !== scroll);
    const border = scroll.offsetHeight - scroll.clientHeight;
    const height = content.current.offsetHeight + border + around.reduce((sum, c) => sum + c.offsetHeight, 0);
    if (height !== told.current) ask({ do: "size", height: (told.current = height) });
  };
  useLayoutEffect(measure);
  useEffect(() => {
    window.addEventListener("resize", measure);
    void document.fonts?.ready.then(measure);
    return () => window.removeEventListener("resize", measure);
  });

  const source = () => {
    if (tooLong) return `That is too long. Keep it under ${LONGEST.toLocaleString("en-US")} characters`;
    if (turn && answering(turn)) return "Working on this PC";
    if (turn) return turn.said ? "Answered on this PC. It can be wrong" : "Runs on this PC";
    if (answer?.state === "done") return `Checked on this PC ${answer.at}`;
    return (!answer && SAZED[sazed]) || "Runs on this PC";
  };
  const prompt = turn ? "Ask a follow-up" : "Ask, or find something to run";
  return (
    <section
      ref={frame}
      aria-label="Sazed"
      onMouseDown={(e) => (e.target as Element).closest("button") && e.preventDefault()}
      className="flex h-full max-h-full flex-col overflow-hidden bg-bg text-ink"
    >
      <div className="flex h-14 flex-none items-center px-4">
        <p role="status" className="sr-only">
          {turn ? answerNews(turn) : answer && news(answer)}
        </p>
        <Input
          ref={input}
          autoFocus
          aria-label={prompt}
          placeholder={prompt}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (e.target.value.trim().toLowerCase() !== query) setAt(0);
          }}
          className="h-full min-w-0 flex-1 border-0 bg-transparent px-0 text-title shadow-none focus-visible:ring-0 md:text-title dark:bg-transparent"
        />
        {turn && answering(turn) && (
          <Button variant="outline" size="sm" onClick={() => ask({ do: "hush" })} className="ml-3">
            Stop
          </Button>
        )}
      </div>
      <div
        onWheel={() => (held.current = true)}
        onMouseDown={(e) => e.target === e.currentTarget && (held.current = true)}
        className="min-h-0 flex-1 overflow-y-auto border-t border-line"
      >
        <div ref={content}>
          {turn ? (
            <Talk turns={talk} again={() => question(turn.asked, true)} fresh={() => open(null)} held={held} />
          ) : answer ? (
            <Answer work={answer} name={nameOf(answer.id)} at={picked} pick={setAt} opened={opened} toggle={toggle} again={() => start(answer.id)} stop={() => ask({ do: "stop" })} />
          ) : (
            <div className="space-y-0.5 p-2">
              {choices.map(({ key, ...choice }, i) => (
                <Row key={key} {...choice} on={i === picked} pick={() => setAt(i)} />
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex h-10 flex-none items-center gap-3 border-t border-line px-4 text-caption text-muted-foreground">
        <span className={cn("min-w-0 truncate", (tooLong || (sazed === "away" && !answer && !turn)) && "text-warn")}>
          {source()}
        </span>
        <Button variant="ghost" size="sm" onClick={() => ask({ do: "hide" })} className="-mr-2 ml-auto text-caption text-muted-foreground">
          {answer?.state === "running" || (turn && answering(turn)) ? "Hide" : "Close"} <Key>Esc</Key>
        </Button>
      </div>
    </section>
  );
}
