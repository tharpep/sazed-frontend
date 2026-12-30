import { useState, type ReactNode } from "react";
import { Check, CircleAlert, CircleX, Diff, LoaderCircle, Undo2 } from "lucide-react";

import { Fold } from "@/components/system";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { MergeCard } from "./data";
import type { Phase } from "./useMerging";
import { factsOf, type Fact, type Tone } from "./words";

const CHANGES_SHOWN = 4;

const ICON: Record<Tone, typeof Check> = { quiet: Diff, undo: Undo2, good: Check, warn: CircleAlert, err: CircleX, busy: LoaderCircle };
const ICON_CLASS: Record<Tone, string> = {
  quiet: "text-muted-foreground",
  undo: "text-muted-foreground",
  good: "text-ok",
  warn: "text-warn",
  err: "text-err",
  busy: "animate-spin text-muted-foreground motion-reduce:animate-none",
};
export const WORD_CLASS: Record<Tone, string> = {
  quiet: "text-ink-2",
  undo: "text-ink-2",
  good: "text-ink",
  warn: "font-medium text-warn",
  err: "font-medium text-err",
  busy: "text-ink-2",
};

export function ToneIcon({ tone, className }: { tone: Tone; className?: string }) {
  const Icon = ICON[tone];
  return <Icon aria-hidden="true" className={cn("size-4 shrink-0", ICON_CLASS[tone], className)} />;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-meta font-medium text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Changes({ changes }: { changes: MergeCard["changes"] }) {
  const [all, setAll] = useState(false);
  const hidden = all ? 0 : changes.length - CHANGES_SHOWN;
  return (
    <>
      <ul className="flex list-disc flex-col gap-1.5 pl-4 text-body text-ink marker:text-muted-foreground">
        {changes.slice(0, hidden > 0 ? CHANGES_SHOWN : undefined).map(({ text, fresh }) => (
          <li key={text} className="[overflow-wrap:anywhere]">
            {text}
            {fresh && (
              <Badge variant="tag" className="ml-1.5 align-middle">
                New
              </Badge>
            )}
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <Button variant="ghost" onClick={() => setAll(true)} className="-my-1 h-11 self-start px-4 text-meta font-normal desk:h-8">
          {hidden} more
        </Button>
      )}
    </>
  );
}

function Facts({ facts }: { facts: Fact[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {facts.map(({ key, tone, text, aside }) => (
        <li key={key} className="flex items-start gap-2.5 text-body">
          <ToneIcon tone={tone} className="mt-0.5" />
          <span className={cn("min-w-0 flex-1", WORD_CLASS[tone])}>{text}</span>
          {aside && <span className="shrink-0 text-meta leading-5 text-muted-foreground tabular-nums">{aside}</span>}
        </li>
      ))}
    </ul>
  );
}

export function CardBody({ card, phase }: { card: MergeCard; phase: Phase }) {
  const { warnings, checked } = factsOf(card, phase);
  return (
    <>
      {warnings.length > 0 && <Facts facts={warnings} />}
      <Section title="What changes">
        <Changes changes={card.changes} />
      </Section>
      {checked.length > 0 && (
        <Section title="Checked">
          <Facts facts={checked} />
        </Section>
      )}
      {card.tryIt.length > 0 && (
        <Section title="How to try it">
          {card.tryIt.map((line) => (
            <p key={line} className="text-body text-ink-2">
              {line}
            </p>
          ))}
        </Section>
      )}
      {card.why && (
        <Fold title="Why it was filed" className="shrink-0">
          <p className="text-body text-ink-2">{card.why}</p>
        </Fold>
      )}
    </>
  );
}
