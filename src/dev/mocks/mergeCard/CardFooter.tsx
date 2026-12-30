import { useRef, type MouseEvent, type ReactNode } from "react";
import { ChevronRight, LoaderCircle } from "lucide-react";

import { Note } from "@/components/system";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { ToneIcon } from "./CardBody";
import { PROJECTS, type MergeCard } from "./data";
import { swapCard, swapToList } from "./place";
import type { Merging } from "./useMerging";
import { afterMerge, askWords, cautions, REFUSAL, staysWords, type Tone } from "./words";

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

interface View {
  tone?: Tone;
  lead?: string;
  text?: string;
  quote?: string;
  beside?: ReactNode;
  buttons?: ReactNode;
  next?: boolean;
}

function OutLink({ card, to = "pull", main, children }: { card: MergeCard; to?: string; main?: boolean; children: ReactNode }) {
  return (
    <a
      href={`https://example.com/${card.repo}/${to}/${card.number}`}
      target="_blank"
      rel="noreferrer"
      className={cn(buttonVariants({ variant: main ? "default" : "outline" }), BUTTON_CLASS)}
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

function NextRow({ card, merging, hush }: { card: MergeCard; merging: Merging; hush: () => void }) {
  const { next, left } = merging.nextAfter(card);
  if (!left) return <p className="text-meta text-ink-2">That was the last one to merge.</p>;
  const go = () => {
    hush();
    if (next) swapCard(next.id);
    else swapToList();
  };
  return (
    <Button
      variant="outline"
      onClick={go}
      className="h-auto min-h-14 w-full shrink justify-between gap-3 px-3 py-2 text-left font-normal whitespace-normal"
    >
      <span className="min-w-0">
        <span className="block text-caption text-muted-foreground">{next ? `Next to merge · ${left} left` : `${left} left`}</span>
        <span className="line-clamp-2 text-body font-medium">{next ? next.name : "None can be merged yet. See the list"}</span>
      </span>
      <ChevronRight aria-hidden="true" className="text-muted-foreground" />
    </Button>
  );
}

function viewOf(card: MergeCard, merging: Merging, hush: () => void): View {
  const step = merging.stepOf(card.id);
  const { phase, mergedAt, liveAt } = step;
  const { move } = merging;
  const github = <OutLink card={card}>On GitHub</OutLink>;
  const askBack = () => {
    hush();
    move(card, "undoAsked", { from: phase });
  };
  const takeBack = !card.undoes && (
    <Button variant="outline" onClick={askBack} className="h-11 shrink-0 desk:h-9">
      Take it back
    </Button>
  );
  const notYet = (
    <Button variant="outline" onClick={() => merging.leave(card.id)} className={BUTTON_CLASS}>
      Not yet
    </Button>
  );
  const askClaude = (
    <Button onClick={() => move(card, "noteAsked", { from: phase })} className={BUTTON_CLASS}>
      Ask Claude to fix it
    </Button>
  );
  const undoWords = "This opens a pull request that undoes it. Nothing changes until you merge that one.";
  const asks = { tone: "warn" as const, lead: cautions(card), text: afterMerge(card) };

  switch (phase) {
    case "asked":
      return {
        ...asks,
        buttons: (
          <>
            <Button onClick={() => move(card, "merging")} className={BUTTON_CLASS}>
              Merge now
            </Button>
            {notYet}
          </>
        ),
      };
    case "merging":
      return { ...asks, buttons: <Busy>Merging…</Busy> };
    case "unsure":
      return { tone: "warn", lead: "GitHub stopped answering.", buttons: <Busy>Looking whether it was merged…</Busy> };
    case "unknown":
      return {
        tone: "warn",
        lead: "Still can't tell.",
        text: "Look on GitHub before you press again.",
        buttons: (
          <div className="col-span-2">
            <OutLink card={card} main>
              On GitHub
            </OutLink>
          </div>
        ),
      };
    case "merged":
      return card.goesLive
        ? {
            tone: "busy",
            lead: step.lost ? "It was merged." : "Merged.",
            text: `${card.undoes ? "The change is gone" : "It goes live"} in about 2 minutes. You can close this.`,
            next: true,
          }
        : { tone: "good", lead: `Merged ${mergedAt}.`, text: "Not live until you deploy it.", beside: takeBack, next: true };
    case "live":
      return { tone: "good", lead: card.undoes ? `Taken back at ${liveAt}` : `Live since ${liveAt}`, beside: takeBack, next: true };
    case "stuck":
      return {
        tone: "err",
        lead: "Merged, but it did not go live.",
        text: "The version from before is still up.",
        buttons: (
          <>
            <OutLink card={card} to="log">
              Open the log
            </OutLink>
            <Button variant="outline" onClick={askBack} className={BUTTON_CLASS}>
              Take it back
            </Button>
          </>
        ),
      };
    case "undoAsked":
      return {
        text: undoWords,
        buttons: (
          <>
            <Button onClick={() => move(card, "undoing")} className={BUTTON_CLASS}>
              Make the undo
            </Button>
            {notYet}
          </>
        ),
      };
    case "undoing":
      return { text: undoWords, buttons: <Busy>Making the undo…</Busy> };
    case "refused":
      return {
        tone: "warn",
        lead: "GitHub said no. Nothing was merged.",
        text: REFUSAL,
        buttons: (
          <>
            {github}
            {askClaude}
          </>
        ),
      };
    case "offline":
      return {
        tone: "warn",
        lead: "Nothing was merged.",
        text: "GitHub is answering again.",
        buttons: (
          <Button onClick={() => move(card, "merging", { again: true })} className={cn(BUTTON_CLASS, "col-span-2")}>
            Try again
          </Button>
        ),
      };
    case "noteAsked":
      return {
        text: `The next Claude session on ${PROJECTS[card.slug]} will read this:`,
        quote: askWords(card, step.from),
        buttons: (
          <>
            <Button onClick={() => move(card, "noted")} className={BUTTON_CLASS}>
              Leave it
            </Button>
            {notYet}
          </>
        ),
      };
    case "noted":
      return {
        tone: "good",
        lead: "Note left.",
        text: `The next Claude session on ${PROJECTS[card.slug]} reads it.`,
        beside: (
          <Button variant="outline" onClick={() => move(card, step.from ?? "ready")} className="h-11 shrink-0 desk:h-9">
            Undo
          </Button>
        ),
        next: true,
      };
  }

  if (card.checks?.failed)
    return { tone: "err", lead: `${card.checks.failed} failed.`, text: "It can't be merged until that passes.", buttons: <>{github}{askClaude}</> };
  if (card.clash)
    return { tone: "warn", lead: "It no longer fits main.", text: "Another change touched the same lines.", buttons: <>{github}{askClaude}</> };

  const checking = phase === "checking";
  return {
    ...(card.changed &&
      !step.seen && {
        tone: "warn" as const,
        lead: `${step.overtaken ? "Nothing was merged. " : ""}It changed since you opened this.`,
        text: "Have another look.",
      }),
    ...(card.undoes && { text: `${staysWords(card)}${checking ? " Its checks are still running." : ""}` }),
    buttons: (
      <>
        {github}
        <Button disabled={checking} onClick={() => move(card, "asked")} className={BUTTON_CLASS}>
          Merge
        </Button>
      </>
    ),
  };
}

export function CardFooter({ card, merging }: { card: MergeCard; merging: Merging }) {
  const quietUntil = useRef(0);
  const hush = () => {
    quietUntil.current = Date.now() + QUIET_MS;
  };
  const dropEarly = (e: MouseEvent) => {
    if (Date.now() >= quietUntil.current) return;
    e.preventDefault();
    e.stopPropagation();
  };
  const { tone = "quiet", lead, text, quote, beside, buttons, next } = viewOf(card, merging, hush);
  const marked = tone === "good" || tone === "busy";
  return (
    <div onClickCapture={dropEarly} className="flex w-full min-w-0 flex-col gap-2.5">
      <div className="flex items-center gap-3 empty:hidden">
        {(lead || text) && (
          <div className="flex min-w-0 flex-1 items-start gap-2 text-body text-ink-2">
            {marked && <ToneIcon tone={tone} className="mt-0.5" />}
            <p role="status" className="min-w-0">
              {lead && <b className={cn("font-medium", LEAD_CLASS[tone])}>{lead}</b>} {text}
            </p>
          </div>
        )}
        {beside}
      </div>
      {quote && <Note className="bg-surface">{quote}</Note>}
      {buttons && <div className="grid grid-cols-2 gap-2">{buttons}</div>}
      {next && <NextRow card={card} merging={merging} hush={hush} />}
    </div>
  );
}
