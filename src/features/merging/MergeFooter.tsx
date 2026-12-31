import type { MouseEvent, ReactNode, RefObject } from "react";
import { ChevronRight, LoaderCircle } from "lucide-react";

import { Note } from "@/components/system";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MergeView } from "@/api/merging";

import { phaseOf, type Flow } from "./flow";
import { ToneIcon } from "./MergeBody";
import { leaveNote, pressMerge, pressUndo, send, takeNoteBack } from "./useMerging";
import { footerWords, type Tone } from "./words";

const BUTTON_CLASS = "h-11 w-full min-w-0 transition-none active:not-aria-[haspopup]:translate-y-0 desk:h-9";
const QUIET_MS = 450;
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
          {next ? next.title : "None can be merged yet. See the list"}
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
  const fix = (
    <>
      <OutLink href={view.url} wide={!view.project}>
        On GitHub
      </OutLink>
      {view.project && (
        <Button onClick={() => send(cardId, { type: "askNote" })} className={BUTTON_CLASS}>
          Ask Claude to fix it
        </Button>
      )}
    </>
  );

  switch (phase) {
    case "asked":
      return {
        buttons: (
          <>
            <Button onClick={() => void pressMerge(cardId, view.head_sha)} className={BUTTON_CLASS}>
              Merge now
            </Button>
            {notYet}
          </>
        ),
      };
    case "merging":
      return { buttons: <Busy>Merging…</Busy> };
    case "looking":
      return { buttons: <Busy>Looking whether it was merged…</Busy> };
    case "unknown":
      return {
        buttons: (
          <OutLink href={view.url} main wide>
            On GitHub
          </OutLink>
        ),
      };
    case "offline":
      return {
        buttons: (
          <Button onClick={() => void pressMerge(cardId, view.head_sha)} className={cn(BUTTON_CLASS, "col-span-2")}>
            Try again
          </Button>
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
    case "undoing":
      return { buttons: <Busy>Making the undo…</Busy> };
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
    case "noting":
      return { buttons: <Busy>Leaving it…</Busy> };
    case "noted":
      return {
        beside: (
          <Button
            variant="outline"
            disabled={flow.press === "unnoting"}
            onClick={() => void takeNoteBack(cardId)}
            className="h-11 shrink-0 desk:h-9"
          >
            {flow.press === "unnoting" ? "Undoing…" : "Undo"}
          </Button>
        ),
        next: true,
      };
    case "refused":
    case "failing":
    case "conflict":
    case "disputed":
      return { buttons: fix };
    case "closed":
      return {
        buttons: (
          <OutLink href={view.url} wide>
            On GitHub
          </OutLink>
        ),
      };
    default:
      return {
        buttons: (
          <>
            <OutLink href={view.url}>On GitHub</OutLink>
            <Button
              disabled={phase !== "ready" || !view.can_merge}
              onClick={() => send(cardId, { type: "ask" })}
              className={BUTTON_CLASS}
            >
              Merge
            </Button>
          </>
        ),
      };
  }
}

export function MergeFooter({ flow, ...ways }: Ways & { flow: Flow }) {
  const { view } = flow;
  if (!view) return null;
  const dropEarly = (e: MouseEvent) => {
    if (Date.now() >= ways.quietUntil.current) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const hushThen = (cardId: string) => {
    ways.quietUntil.current = Date.now() + QUIET_MS;
    ways.onOpen(cardId);
  };
  const { tone, lead, text, quote } = footerWords(flow, Date.now());
  const { beside, buttons, next } = partsOf(flow, view, { ...ways, onOpen: hushThen });
  const marked = tone === "good" || tone === "busy";
  return (
    <div onClickCapture={dropEarly} className="flex w-full min-w-0 flex-col gap-2.5">
      <div className="flex items-center gap-3 empty:hidden">
        {(lead || text) && (
          <div className="flex min-w-0 flex-1 items-start gap-2 text-body text-ink-2">
            {marked && <ToneIcon tone={tone} className="mt-0.5" />}
            <p role="status" className="min-w-0 [overflow-wrap:anywhere]">
              {lead && <b className={cn("font-medium", LEAD_CLASS[tone])}>{lead}</b>} {text}
            </p>
          </div>
        )}
        {beside}
      </div>
      {quote && <Note className="bg-surface">{quote}</Note>}
      {buttons && <div className="grid grid-cols-2 gap-2">{buttons}</div>}
      {next && <NextRow view={view} go={{ onOpen: hushThen, onSeeList: ways.onSeeList }} />}
    </div>
  );
}
