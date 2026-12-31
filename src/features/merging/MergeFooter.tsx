import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode, type RefObject } from "react";
import { ChevronRight, LoaderCircle } from "lucide-react";

import { Note } from "@/components/system";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MergeView } from "@/api/merging";

import { canMerge, phaseOf, type Flow, type Phase } from "./flow";
import { ToneIcon } from "./MergeBody";
import { leaveNote, pressMerge, pressUndo, readMerge, send, takeNoteBack } from "./useMerging";
import { footerWords, overdueAt, type Tone } from "./words";

const BUTTON_CLASS = "h-11 w-full min-w-0 transition-none active:not-aria-[haspopup]:translate-y-0 desk:h-9";
const QUIET_MS = 450;
const BUSY_WORDS: Partial<Record<Phase, string>> = {
  merging: "Merging…",
  looking: "Looking whether it was merged…",
  undoing: "Making the undo…",
  noting: "Leaving it…",
};
const TAKING_BACK = "Undoing…";
const LEAD_CLASS: Record<Tone, string> = {
  quiet: "text-ink",
  undo: "text-ink",
  good: "text-ink",
  warn: "text-warn",
  err: "text-err",
  busy: "text-ink",
};

interface Ways {
  cardId: string;
  quietUntil: RefObject<number>;
  stillOn: (cardId: string) => boolean;
  onOpen: (cardId: string) => void;
  onSeeList: () => void;
}

interface Parts {
  beside?: ReactNode;
  buttons?: ReactNode;
  next?: boolean;
}

function OutLink({ href, main, wide, children }: { href: string; main?: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(buttonVariants({ variant: main ? "default" : "outline" }), BUTTON_CLASS, wide && "col-span-2")}
    >
      {children}
    </a>
  );
}

function Busy({ children }: { children: ReactNode }) {
  return (
    <Button variant="outline" disabled className={cn(BUTTON_CLASS, "col-span-2 text-ink-2 disabled:opacity-100")}>
      <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
      {children}
    </Button>
  );
}

function NextRow({ view, go }: { view: MergeView; go: Pick<Ways, "onOpen" | "onSeeList"> }) {
  const { next, left } = view;
  if (!next && !left) return <p className="text-meta text-ink-2">That was the last one to merge.</p>;
  return (
    <Button
      variant="outline"
      onClick={() => (next ? go.onOpen(next.card_id) : go.onSeeList())}
      className="h-auto min-h-14 w-full shrink justify-between gap-3 px-3 py-2 text-left font-normal whitespace-normal"
    >
      <span className="min-w-0">
        <span className="block text-caption text-muted-foreground">{next ? `Next to merge · ${left} left` : `${left} left`}</span>
        <span className="line-clamp-2 text-body font-medium [overflow-wrap:anywhere]">
          {next ? next.title : "The rest need a closer look. See the list"}
        </span>
      </span>
      <ChevronRight aria-hidden="true" className="text-muted-foreground" />
    </Button>
  );
}

function partsOf(flow: Flow, view: MergeView, { cardId, quietUntil, stillOn, onOpen }: Ways): Parts {
  const phase = phaseOf(flow);
  const hush = () => {
    quietUntil.current = Date.now() + QUIET_MS;
  };
  const askBack = () => {
    hush();
    if (view.undo) onOpen(view.undo);
    else send(cardId, { type: "askUndo" });
  };
  const takeBack = !view.undoes && (
    <Button variant="outline" onClick={askBack} className="h-11 shrink-0 desk:h-9">
      Take it back
    </Button>
  );
  const notYet = (
    <Button variant="outline" onClick={() => send(cardId, { type: "notYet" })} className={BUTTON_CLASS}>
      Not yet
    </Button>
  );
  const merge = () => {
    if (view.head_sha) void pressMerge(cardId, view.head_sha);
  };
  const lookAgain = () => {
    if (send(cardId, { type: "look", at: Date.now() })) void readMerge(cardId);
  };
  const askClaude = view.project && (
    <Button onClick={() => send(cardId, { type: "askNote" })} className={BUTTON_CLASS}>
      Ask Claude to fix it
    </Button>
  );
  const fix = (
    <>
      {view.url && (
        <OutLink href={view.url} wide={!view.project}>
          On GitHub
        </OutLink>
      )}
      {askClaude}
    </>
  );

  switch (phase) {
    case "asked":
      return {
        buttons: (
          <>
            <Button onClick={merge} className={BUTTON_CLASS}>
              Merge now
            </Button>
            {notYet}
          </>
        ),
      };
    case "merging":
    case "looking":
    case "undoing":
    case "noting":
      return { buttons: <Busy>{BUSY_WORDS[phase]}</Busy> };
    case "unknown":
      return {
        buttons: (
          <>
            {view.url && (
              <OutLink href={view.url} main>
                On GitHub
              </OutLink>
            )}
            <Button variant="outline" onClick={lookAgain} className={cn(BUTTON_CLASS, !view.url && "col-span-2")}>
              Look again
            </Button>
          </>
        ),
      };
    case "offline":
      return {
        buttons: (
          <Button onClick={merge} className={cn(BUTTON_CLASS, "col-span-2")}>
            Try again
          </Button>
        ),
      };
    case "refused":
      if (!canMerge(view)) return { buttons: fix };
      return {
        buttons: (
          <>
            <Button variant="outline" onClick={merge} className={cn(BUTTON_CLASS, !view.project && "col-span-2")}>
              Try again
            </Button>
            {askClaude}
          </>
        ),
      };
    case "waiting":
      return { next: true };
    case "live":
    case "merged":
      return { beside: takeBack, next: true };
    case "stuck":
      return {
        buttons: (
          <>
            {view.live?.url && (
              <OutLink href={view.live.url} wide={!!view.undoes}>
                Open the log
              </OutLink>
            )}
            {!view.undoes && (
              <Button variant="outline" onClick={askBack} className={cn(BUTTON_CLASS, !view.live?.url && "col-span-2")}>
                Take it back
              </Button>
            )}
          </>
        ),
      };
    case "undoAsked":
      return {
        buttons: (
          <>
            <Button onClick={() => void pressUndo(cardId).then((undo) => undo && stillOn(cardId) && onOpen(undo))} className={BUTTON_CLASS}>
              Make the undo
            </Button>
            {notYet}
          </>
        ),
      };
    case "noteAsked":
      return {
        buttons: (
          <>
            <Button onClick={() => void leaveNote(cardId)} className={BUTTON_CLASS}>
              Leave it
            </Button>
            {notYet}
          </>
        ),
      };
    case "noted":
      return {
        beside: (
          <Button
            variant="outline"
            disabled={flow.press === "unnoting"}
            onClick={() => void takeNoteBack(cardId)}
            className="h-11 shrink-0 desk:h-9"
          >
            {flow.press === "unnoting" ? TAKING_BACK : "Undo"}
          </Button>
        ),
        next: true,
      };
    case "failing":
    case "conflict":
    case "disputed":
      return { buttons: fix };
    case "closed":
      return {
        buttons: view.url && (
          <OutLink href={view.url} wide>
            On GitHub
          </OutLink>
        ),
      };
    default:
      return {
        buttons: (
          <>
            {view.url && <OutLink href={view.url}>On GitHub</OutLink>}
            <Button
              disabled={phase !== "ready" || !canMerge(view)}
              onClick={() => send(cardId, { type: "ask" })}
              className={cn(BUTTON_CLASS, !view.url && "col-span-2")}
            >
              Merge
            </Button>
          </>
        ),
      };
  }
}

function useRedrawAt(at: number | null) {
  const [, redraw] = useState(0);
  useEffect(() => {
    if (at === null || at <= Date.now()) return;
    const timer = setTimeout(() => redraw((n) => n + 1), at - Date.now());
    return () => clearTimeout(timer);
  }, [at]);
}

function useKeptFocus(pressed: RefObject<HTMLElement | null>) {
  const words = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const was = pressed.current;
    if (!was || (was.isConnected && !was.matches(":disabled"))) return;
    pressed.current = null;
    const at = document.activeElement;
    if (!at || at === document.body || at === was || at.getAttribute("data-slot") === "detail-panel")
      words.current?.focus({ preventScroll: true });
  });
  return words;
}

export function MergeFooter({ flow, pressed, ...ways }: Ways & { flow: Flow; pressed: RefObject<HTMLElement | null> }) {
  const { view } = flow;
  const words = useKeptFocus(pressed);
  useRedrawAt(view ? overdueAt(view) : null);
  if (!view) return null;
  const hold = (target: EventTarget) => {
    const control = (target as Element).closest<HTMLElement>("button, a");
    if (control) pressed.current = control;
  };
  const onPress = (e: MouseEvent) => {
    if (Date.now() >= ways.quietUntil.current) return hold(e.target);
    e.preventDefault();
    e.stopPropagation();
  };
  const onLeave = (e: FocusEvent) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) pressed.current = null;
  };
  const hushThen = (cardId: string) => {
    ways.quietUntil.current = Date.now() + QUIET_MS;
    ways.onOpen(cardId);
  };
  const phase = phaseOf(flow);
  const { tone, lead, text, quote } = footerWords(flow, Date.now());
  const { beside, buttons, next } = partsOf(flow, view, { ...ways, onOpen: hushThen });
  const marked = tone === "good" || tone === "busy";
  const said = !!(lead || text);
  const busy = flow.press === "unnoting" ? TAKING_BACK : BUSY_WORDS[phase];
  const link = phase === "refused" && canMerge(view) ? view.url : null;
  return (
    <div onClickCapture={onPress} onFocus={(e) => hold(e.target)} onBlur={onLeave} className="flex w-full min-w-0 flex-col gap-2.5">
      <div className={said || beside ? "flex items-center gap-3" : "sr-only"}>
        <div
          ref={words}
          role="status"
          tabIndex={-1}
          className={cn(
            "rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-primary",
            said ? "flex min-w-0 flex-1 items-start gap-2 text-body text-ink-2" : "sr-only"
          )}
        >
          {said && marked && <ToneIcon tone={tone} className="mt-0.5" />}
          <p className="min-w-0 [overflow-wrap:anywhere]">
            {lead && <b className={cn("font-medium", LEAD_CLASS[tone])}>{lead}</b>} {text}
            {link && (
              <>
                {" "}
                <a
                  href={link}
                  target="_blank"
                  rel="noreferrer"
                  className="relative whitespace-nowrap text-primary underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-3"
                >
                  On GitHub
                </a>
              </>
            )}
            {busy && <span className="sr-only"> {busy}</span>}
          </p>
        </div>
        {beside}
      </div>
      {quote && <Note className="bg-surface">{quote}</Note>}
      {buttons && (
        <div key={phase} className="grid grid-cols-2 gap-2">
          {buttons}
        </div>
      )}
      {next && <NextRow key={view.card_id} view={view} go={{ onOpen: hushThen, onSeeList: ways.onSeeList }} />}
    </div>
  );
}
