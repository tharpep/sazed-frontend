import { useState, type ComponentType, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Archive, Ellipsis, Mic, Search } from "lucide-react";

import { HUB_ICON } from "@/components/shell/hubMeta";
import { Chip, Fold, ListRow, ListSection, Note, SectionHead, StatusPill, type Tone } from "@/components/system";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Composer } from "@/features/chat/Composer";
import { MessageBlock } from "@/features/chat/MessageBlock";
import { useIsMobile } from "@/hooks/useIsMobile";
import { cn } from "@/lib/utils";
import { jobRunning } from "@/mock/infoJobSamples";
import type { MessageBlock as Block } from "@/mock/data";
import { HUB_VIEWS } from "@/nav/hubViews";
import { LINES } from "./data";

type Icon = ComponentType<{ className?: string }>;

export type Entry =
  | { kind: "day"; label: string }
  | { kind: "away"; label: string }
  | { kind: "archive" }
  | { kind: "msg"; role: "user" | "assistant"; text: string; spoken?: string; started?: string; blocks?: Block[] }
  | { kind: "task"; tone: Tone; state: string; text: string; detail: string; time: string; actions?: string[] }
  | { kind: "brief"; title: string; time: string; text: string; actions: string[] };

export const VOICE_JOB: Block = {
  type: "ui",
  component: "JobWidget",
  props: {
    ...jobRunning,
    pr_url: undefined,
    title: "Fix the voice lag on the Display",
    recent_steps: ["Read: src/features/display/useVoice.ts", "Edit: src/features/display/voiceTiming.ts"],
    elapsed_s: 720,
  },
};

const say = (text: string, extra: Partial<Extract<Entry, { kind: "msg" }>> = {}): Entry => ({ kind: "msg", role: "assistant", text, ...extra });
const ask = (text: string, extra: Partial<Extract<Entry, { kind: "msg" }>> = {}): Entry => ({ kind: "msg", role: "user", text, ...extra });

export const YESTERDAY: Entry[] = [
  { kind: "day", label: "Yesterday" },
  ask(LINES.roughAsk),
  say(LINES.roughAnswer),
  ask(LINES.holdAsk),
  say(LINES.holdAnswer),
];

export const THIS_MORNING: Entry[] = [
  { kind: "day", label: "Today" },
  ask(LINES.dayAsk, { spoken: "Said at the Display, 7:52 AM" }),
  say(LINES.dayAnswer, { spoken: "Spoken at the Display" }),
  ask(LINES.noteAsk, { spoken: "Said at the Display, 8:03 AM" }),
  say(LINES.noteAnswer, { spoken: "Spoken at the Display" }),
];

export const CHOICE: Entry[] = [ask(LINES.choiceAsk), say(LINES.choiceAnswer)];
export const FLIGHT: Entry[] = [ask(LINES.flightAsk), say(LINES.flightAnswer)];
export { ask, say };

function Divider({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "primary" }) {
  return (
    <div className={cn("flex items-center gap-3 text-meta", tone === "primary" ? "text-primary" : "text-muted")}>
      <i className={cn("h-px flex-1", tone === "primary" ? "bg-primary/40" : "bg-line")} />
      {children}
      <i className={cn("h-px flex-1", tone === "primary" ? "bg-primary/40" : "bg-line")} />
    </div>
  );
}

function Actions({ labels }: { labels: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {labels.map((label, i) => (
        <Button key={label} variant={i === 0 ? "default" : "outline"} size="sm" className="min-h-11 desk:min-h-0">
          {label}
        </Button>
      ))}
    </div>
  );
}

function Row({ entry, onArchive }: { entry: Entry; onArchive?: () => void }) {
  switch (entry.kind) {
    case "day":
      return <Divider>{entry.label}</Divider>;
    case "away":
      return <Divider tone="primary">{entry.label}</Divider>;
    case "archive":
      return (
        <Note lead="Before the thread:">
          50 earlier conversations, kept read-only.{" "}
          <Button variant="link" className="h-auto p-0 text-meta" onClick={onArchive}>
            Open the archive
          </Button>
        </Note>
      );
    case "task":
      return (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface px-3 py-2.5">
          <div className="flex items-center gap-2">
            <StatusPill tone={entry.tone} pulse={entry.tone === "accent"}>
              {entry.state}
            </StatusPill>
            <span className="ml-auto text-caption text-muted">{entry.time}</span>
          </div>
          <span className="text-body font-medium text-ink">{entry.text}</span>
          <p className="text-meta text-ink-2">{entry.detail}</p>
          {entry.actions && <Actions labels={entry.actions} />}
        </div>
      );
    case "brief":
      return (
        <Card size="sm">
          <CardHeader>
            <CardTitle>{entry.title}</CardTitle>
            <CardDescription className="text-meta">From Sazed, {entry.time}</CardDescription>
            <CardAction>
              <Badge variant="tag">Clears tonight</Badge>
            </CardAction>
          </CardHeader>
          <CardContent className="text-ink">{entry.text}</CardContent>
          <CardFooter className="gap-2">
            {entry.actions.map((label, i) => (
              <Button key={label} variant={i === 0 ? "default" : "outline"} size="sm" className="min-h-11 desk:min-h-0">
                {label}
              </Button>
            ))}
            <Button variant="ghost" size="sm" className="ml-auto min-h-11 desk:min-h-0">
              Pin
            </Button>
          </CardFooter>
        </Card>
      );
    default: {
      const user = entry.role === "user";
      return (
        <div>
          <MessageBlock message={{ role: entry.role, content: entry.text, blocks: entry.blocks }} />
          {(entry.spoken || entry.started) && (
            <div className={cn("mt-1 flex items-center gap-1 text-caption text-muted", user && "justify-end")}>
              {entry.spoken && <Mic className="size-3" aria-hidden="true" />}
              {entry.spoken ?? entry.started}
            </div>
          )}
        </div>
      );
    }
  }
}

/** The one conversation, opened scrolled to now. */
export function Thread({ entries, onArchive }: { entries: Entry[]; onArchive?: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6">
        {entries.map((e, i) => (
          <Row key={i} entry={e} onArchive={onArchive} />
        ))}
      </div>
    </div>
  );
}

export function ChatComposer({ mic = false }: { mic?: boolean }) {
  return (
    <div className="border-t border-line px-4 py-3">
      <div className="mx-auto flex max-w-2xl items-end gap-2">
        {mic && (
          <Button variant="outline" aria-label="Talk to Sazed" className="size-11 rounded-full desk:size-10">
            <Mic className="size-5 text-primary" />
          </Button>
        )}
        <div className="min-w-0 flex-1 [&>div>div]:max-w-none">
          <Composer variant="hero" onSend={() => undefined} placeholder="Message Sazed" />
        </div>
      </div>
    </div>
  );
}

export function TasksPanel() {
  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="flex flex-col gap-2">
        <SectionHead title="Needs you" count={2} />
        <ListSection>
          <ListRow
            leading={<i className="mt-1.5 block size-2 rounded-full bg-warn" />}
            title="Queue the balance test fix?"
            description="Approval. It opens a pull request; nothing merges without you."
            detail={<div className="mt-2"><Actions labels={["Approve", "Not now"]} /></div>}
            wrap
          />
          <ListRow
            leading={<i className="mt-1.5 block size-2 rounded-full bg-warn" />}
            title="Old date helper names: keep or rename?"
            description="Question from the date helpers task."
            detail={<div className="mt-2"><Actions labels={["Answer"]} /></div>}
            wrap
          />
        </ListSection>
      </div>
      <div className="flex flex-col gap-2">
        <SectionHead title="Running" count={2} />
        <ListSection>
          <ListRow
            leading={<i className="mt-1.5 block size-2 animate-pulse rounded-full bg-primary" />}
            title="Fix the voice lag on the Display"
            description="Editing voiceTiming.ts"
            meta="12 min"
            wrap
          />
          <ListRow
            leading={<i className="mt-1.5 block size-2 animate-pulse rounded-full bg-primary" />}
            title="File this morning's notes"
            description="3 of 5 filed"
            meta="1 min"
            wrap
          />
        </ListSection>
      </div>
      <div className="flex flex-col gap-2">
        <SectionHead title="Parked" count={1} />
        <ListSection>
          <ListRow leading={<i className="mt-1.5 block size-2 rounded-full border border-muted" />} title="Finance slice 3" description="Parked by you until Friday" wrap />
        </ListSection>
      </div>
      <Fold title="Done, waiting for you to close" summary={2}>
        <div className="flex flex-col divide-y divide-line">
          {["Wake-word note filed", "Calendar linked again"].map((t) => (
            <div key={t} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 text-body text-ink">{t}</span>
              <Button variant="outline" size="sm" className="min-h-11 desk:min-h-0">
                Close
              </Button>
            </div>
          ))}
        </div>
      </Fold>
      <Note>Each change here also posts into the thread. Only you close a task.</Note>
    </div>
  );
}

export function TasksChip() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="flex justify-center border-t border-line px-4 pt-2">
        <Chip tone="warn" onClick={() => setOpen(true)}>
          5 tasks, 2 need you
        </Chip>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Tasks</SheetTitle>
            <SheetDescription>Work under way, and what waits on you.</SheetDescription>
          </SheetHeader>
          <TasksPanel />
        </SheetContent>
      </Sheet>
    </>
  );
}

const ARCHIVE = [
  ["Board contents inquiry", "Dec 3"],
  ["Thor Linux gaming plan", "Dec 2"],
  ["Weekly calendar overview", "Nov 11"],
  ["Tomorrow's meetings", "Nov 11"],
  ["Checking unread email", "Nov 10"],
];

export function ArchiveSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const phone = useIsMobile();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={phone ? "bottom" : "right"} className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Before the thread</SheetTitle>
          <SheetDescription>50 earlier conversations. Read-only; new talk goes into the thread.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-4">
          <ListSection>
            {ARCHIVE.map(([title, when]) => (
              <ListRow key={title} flush title={title} meta={when} onClick={() => undefined} />
            ))}
          </ListSection>
          <p className="mt-2 text-meta text-muted">45 more, searchable</p>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export interface HeadAction {
  label: string;
  icon: Icon;
  onClick?: () => void;
}

const RAIL_ITEM =
  "relative h-auto w-14 flex-none flex-col gap-0.5 rounded-lg px-0 pt-1.5 pb-1 text-caption leading-[14px] font-normal text-muted hover:bg-transparent hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-ink dark:aria-[current=page]:bg-raised";

function Rail() {
  return (
    <nav aria-label="Hubs" className="flex w-16 flex-none flex-col items-center gap-1 pt-3">
      {HUB_VIEWS.map((h) => {
        const I = HUB_ICON[h.id];
        return (
          <Button key={h.id} variant="ghost" aria-current={h.id === "chat" ? "page" : undefined} className={RAIL_ITEM}>
            <I className="size-[18px]" aria-hidden="true" />
            {h.label}
          </Button>
        );
      })}
    </nav>
  );
}

const PHONE_BAR = ["home", "chat", "work", "apps"] as const;

function PhoneBar() {
  return (
    <nav aria-label="Hubs" className="grid h-14 flex-none grid-cols-5 border-t border-line bg-bg">
      {PHONE_BAR.map((id) => {
        const I = HUB_ICON[id];
        const label = HUB_VIEWS.find((h) => h.id === id)!.label;
        return (
          <Button key={id} variant="ghost" aria-current={id === "chat" ? "page" : undefined} className="h-full flex-col gap-0.5 rounded-none text-caption font-normal text-muted aria-[current=page]:text-ink">
            <I className="size-5" aria-hidden="true" />
            {label}
          </Button>
        );
      })}
      <Button variant="ghost" className="h-full flex-col gap-0.5 rounded-none text-caption font-normal text-muted">
        <Ellipsis className="size-5" aria-hidden="true" />
        More
      </Button>
    </nav>
  );
}

interface ChatShellProps {
  actions: HeadAction[];
  children: ReactNode;
  composer: ReactNode;
  aside?: ReactNode;
  phoneAbove?: ReactNode;
}

/** The console's shell around the chat: rail and title row on desktop, header and hub bar on phones. */
export function ChatShell({ actions, children, composer, aside, phoneAbove }: ChatShellProps) {
  const phone = useIsMobile();
  if (phone) {
    return (
      <div className="flex h-full flex-col bg-bg">
        <header className="flex h-[54px] flex-none items-center gap-1 border-b border-line pl-4 pr-1">
          <span className="text-title font-medium text-ink">Sazed</span>
          <span className="ml-auto" />
          {actions.map((a) => (
            <Button key={a.label} variant="ghost" aria-label={a.label} className="size-11" onClick={a.onClick}>
              <a.icon className="size-5" />
            </Button>
          ))}
        </header>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        {phoneAbove}
        {composer}
        <PhoneBar />
      </div>
    );
  }
  return (
    <div className="flex h-full bg-sidebar">
      <Rail />
      <div className="my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-bg">
        <div className="flex h-12 flex-none items-center gap-2 border-b border-line px-4">
          <span className="text-title font-medium text-ink">Chat</span>
          <span className="ml-auto" />
          {actions.map((a) => (
            <Button key={a.label} variant="outline" size="sm" onClick={a.onClick}>
              <a.icon aria-hidden="true" />
              {a.label}
            </Button>
          ))}
        </div>
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            {children}
            {composer}
          </div>
          {aside && <aside className="w-[23rem] flex-none overflow-y-auto border-l border-line">{aside}</aside>}
        </div>
      </div>
    </div>
  );
}

export const SEARCH: HeadAction = { label: "Search the thread", icon: Search };
export const ARCHIVE_ACTION = (onClick: () => void): HeadAction => ({ label: "Earlier conversations", icon: Archive, onClick });

/** A chat mockup: a one-line description over the shell, or the shell alone under `?bare`. */
export function ChatMock({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  const [search] = useSearchParams();
  if (search.has("bare")) return <div className="h-dvh">{children}</div>;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2 md:px-8">
        <span className="text-body font-medium text-ink">{title}</span>
        <span className="text-meta text-ink-2">{about}</span>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
