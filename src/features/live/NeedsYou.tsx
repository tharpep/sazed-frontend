import { Fragment } from "react";
import { Hand, Map as MapIcon, MessageSquare, Server, ShieldQuestionMark, Workflow } from "lucide-react";

import type { LiveNeed, LiveNeedKind } from "@/api/live";
import { Button } from "@/components/ui/button";
import type { ItemRef } from "@/store/navStore";
import { plural, secondsBetween, span } from "./format";
import { useLiveNav, type LiveNav } from "./liveNav";

const ICON: Record<LiveNeedKind, typeof Hand> = {
  question: Hand,
  held: ShieldQuestionMark,
  job: Hand,
  card: Server,
  dispatch: Workflow,
  plan: MapIcon,
  confirmations: MessageSquare,
};

function cardRef(id: string): ItemRef {
  return id.startsWith("job:") ? { kind: "job", id: id.slice("job:".length) } : { kind: "backlog", id: id.replace(/^item:/, "") };
}

const ROW = "flex w-full items-center gap-3 px-3 py-2.5 text-left";

function opener(need: LiveNeed, nav: LiveNav): (() => void) | null {
  const cardId = need.ref.card_id;
  if (need.kind === "card" && cardId) return () => nav.openItem(cardRef(cardId));
  if (need.kind === "plan") return () => nav.go("work", "plans");
  return null;
}

function RowBody({ need, nowMs }: { need: LiveNeed; nowMs: number }) {
  const Icon = ICON[need.kind];
  return (
    <>
      <Icon aria-hidden="true" className="size-5 flex-none text-warn" />
      <span className="flex min-w-0 flex-1 flex-col items-start">
        <span className="max-w-full truncate text-body font-medium text-ink">{need.title}</span>
        <span className="max-w-full truncate text-meta font-normal text-ink-2">
          {need.source}
          {need.since && (
            <>
              {" · waiting "}
              <span className="font-mono">{span(secondsBetween(need.since, nowMs))}</span>
            </>
          )}
        </span>
      </span>
    </>
  );
}

function BlockingRow({ need, nowMs }: { need: LiveNeed; nowMs: number }) {
  const open = opener(need, useLiveNav());
  if (!open) {
    return (
      <div className={ROW}>
        <RowBody need={need} nowMs={nowMs} />
      </div>
    );
  }
  return (
    <Button
      variant="ghost"
      onClick={open}
      className={`${ROW} h-auto justify-start rounded-none font-normal whitespace-normal text-ink hover:bg-warn/15 phone:min-h-11`}
    >
      <RowBody need={need} nowMs={nowMs} />
    </Button>
  );
}

interface Part {
  key: string;
  label: string;
  open: () => void;
}

function confirmationCount(need: LiveNeed): number {
  const n = Number.parseInt(need.title, 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function cardsOpener(rows: LiveNeed[], nav: LiveNav): () => void {
  const only = rows.length === 1 ? rows[0].ref.card_id : null;
  return () => (only ? nav.openItem(cardRef(only)) : nav.go("work", "board"));
}

const ACT_WORDS = [
  ["merge", "to merge"],
  ["hand", "by hand"],
  ["answer", "to answer"],
  ["say", "to say"],
] as const;

function actOf(need: LiveNeed): string | null {
  if (need.act === "plan" || ACT_WORDS.some(([act]) => act === need.act)) return need.act ?? null;
  if (need.kind === "card") return "answer";
  return need.kind === "plan" ? "plan" : null;
}

function actParts(waiting: LiveNeed[], nav: LiveNav): Part[] {
  const parts: Part[] = ACT_WORDS.flatMap(([act, words]) => {
    const rows = waiting.filter((n) => actOf(n) === act);
    return rows.length ? [{ key: act, label: `${rows.length} ${words}`, open: cardsOpener(rows, nav) }] : [];
  });
  const plans = waiting.filter((n) => actOf(n) === "plan").length;
  if (plans > 0)
    parts.push({ key: "plans", label: `${plural(plans, "plan", "plans")} to read`, open: () => nav.go("work", "plans") });
  return parts;
}

function kindParts(waiting: LiveNeed[], nav: LiveNav): Part[] {
  const plans = waiting.filter((n) => n.kind === "plan");
  const ready = waiting.filter((n) => n.kind === "card");
  const parts: Part[] = [];
  if (plans.length > 0)
    parts.push({ key: "plans", label: `${plural(plans.length, "plan", "plans")} to approve`, open: () => nav.go("work", "plans") });
  if (ready.length > 0) parts.push({ key: "ready", label: `${ready.length} ready to merge`, open: cardsOpener(ready, nav) });
  return parts;
}

function lineParts(needs: LiveNeed[], nav: LiveNav): Part[] {
  const waiting = needs.filter((n) => !n.blocking);
  const confirmations = waiting.filter((n) => n.kind === "confirmations").reduce((sum, n) => sum + confirmationCount(n), 0);
  const parts = needs.some((n) => n.act) ? actParts(waiting, nav) : kindParts(waiting, nav);
  if (confirmations > 0)
    parts.push({
      key: "confirmations",
      label: plural(confirmations, "confirmation", "confirmations"),
      open: () => nav.go("chat", "conversation"),
    });
  return parts;
}

const LINE_KINDS: readonly LiveNeedKind[] = ["plan", "card", "confirmations"];

export function showsNeeds(needs: LiveNeed[]): boolean {
  return needs.some((n) => n.blocking || LINE_KINDS.includes(n.kind));
}

function WaitingLine({ parts }: { parts: Part[] }) {
  return (
    <div className="flex flex-wrap items-center px-0.5 text-meta text-muted-foreground">
      {parts.map((part, i) => (
        <Fragment key={part.key}>
          {i > 0 && <span aria-hidden="true">·</span>}
          <Button variant="ghost" onClick={part.open} className="h-auto min-h-9 px-1.5 text-meta font-normal text-ink-2 phone:min-h-11">
            {part.label}
          </Button>
        </Fragment>
      ))}
    </div>
  );
}

export function NeedsYou({ needs, nowMs }: { needs: LiveNeed[]; nowMs: number }) {
  const nav = useLiveNav();
  const blocking = needs.filter((n) => n.blocking);
  const parts = lineParts(needs, nav);
  const box = blocking.length > 0 && (
    <div className="flex flex-col divide-y divide-warn/25 overflow-hidden rounded-lg border border-warn/40 bg-warn/10">
      {blocking.map((need, i) => (
        <BlockingRow key={i} need={need} nowMs={nowMs} />
      ))}
    </div>
  );
  if (parts.length === 0) return box;
  return (
    <div className="flex flex-col gap-1">
      {box}
      <WaitingLine parts={parts} />
    </div>
  );
}
