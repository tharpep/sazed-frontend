import { useLayoutEffect, useRef, useState } from "react";

import type { NeedsCard } from "@/api/command";
import { errorText } from "@/api/homelab";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Facts, ListRow, ListSection, Note, SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Choices, OR_YOUR_WAY } from "@/features/jobs/JobParts";
import { cn } from "@/lib/utils";

import { CardActions } from "./CardActions";
import { DigestList } from "./DigestList";
import { wasRefused } from "./giveUp";
import { HeldActions } from "./HeldActions";
import { downLine, missedLine, missedSince, waitingFrom, waitingLine, waitingTitle, type Waiting } from "./morning";
import { TAP_CLASS } from "./MorningRows";
import { dispatchPlan } from "./NeedsYou";
import { askSheet, failedWord, stuckTarget } from "./phoneBrief";
import { StaleBanner } from "./SessionHealth";
import { ago } from "./summary";
import { PLACE, priorityPage, type Open, type Panel, type Target } from "./targets";
import type { Morning } from "./useMorning";
import { useSettleWhen } from "./useSettleWhen";

interface MorningPanelProps {
  morning: Morning;
  panel: { panel: Panel; open: boolean } | null;
  onOpen: Open;
  onClose: () => void;
}

function heading(panel: Panel, morning: Morning): { title: string; description?: string } {
  const { lines } = morning;
  if (!lines) return { title: "" };
  if (panel.kind === "priority") {
    const found = lines.candidates.find((c) => c.key === panel.key);
    return { title: found?.title ?? "No longer on your list", description: found?.about ?? undefined };
  }
  if (panel.kind === "stale") return { title: "Cards with no session" };
  if (panel.kind === "missed") {
    const { digest } = morning.record;
    return {
      title: missedLine(lines.brief, digest).title,
      description: missedSince(lines.brief, digest, morning.since, morning.marked, morning.now),
    };
  }
  if (panel.kind === "dated") return { title: "Today" };
  if (panel.kind === "down") return { title: lines.down.length ? downLine(lines.down).title : "All services are up" };
  if (lines.waiting.length === 0) return { title: lines.missing.waiting ?? "Nothing waits for you" };
  return { title: lines.waiting.length === 1 ? waitingFrom(lines.waiting[0]) : waitingLine(lines.waiting).title };
}

function stuckPage(card: NeedsCard): Target {
  const plan = dispatchPlan(card);
  const target = stuckTarget(card);
  if (target === "job") return { kind: "job", id: card.job_id! };
  return target === "plan" && plan ? { kind: "dispatch", plan } : { kind: "card", card };
}

type Problem = { lead: string; words: string };
type Send = "sending" | Problem;

const questionKey = (item: Waiting) => `${item.id}\n${waitingTitle(item)}`;

function without<T>(all: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _gone, ...rest } = all;
  return rest;
}

const UNANSWERED: Problem = { lead: "Sazed didn't answer.", words: "It may have been sent. If the question stays here, send it again." };

const problemOf = (err: unknown): Problem =>
  wasRefused(err) ? { lead: "That wasn't sent.", words: `Sazed refused it: ${errorText(err)}` } : UNANSWERED;

export function MorningPanel({ morning, panel, onOpen, onClose }: MorningPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sends, setSends] = useState<Record<string, Send>>({});
  const latest = useRef(panel);
  useLayoutEffect(() => {
    latest.current = panel;
  }, [panel]);
  const send = async (item: Waiting, text: string, alone: boolean) => {
    const key = questionKey(item);
    const opened = latest.current;
    setSends((all) => ({ ...all, [key]: "sending" }));
    try {
      await morning.answer(item, text, () => {
        setSends((all) => without(all, key));
        setDrafts((all) => without(all, key));
      });
    } catch (err) {
      setSends((all) => ({ ...all, [key]: problemOf(err) }));
      return;
    }
    if (alone && latest.current === opened) onClose();
  };
  const shown = panel?.panel;
  const { lines, next } = morning;
  const { digest, note, fine } = morning.record;
  const priority = shown?.kind === "priority" ? morning.priorities.find((p) => p.key === shown.key) : undefined;
  const head = shown ? heading(shown, morning) : { title: "" };

  return (
    <DetailPanel
      open={panel?.open ?? false}
      title={head.title}
      description={head.description}
      onClose={onClose}
      footer={
        priority ? (
          <>
            <Button className={TAP_CLASS} onClick={() => onOpen(priorityPage(priority))}>
              Open {PLACE[priority.kind]}
            </Button>
            {next && (
              <Button
                variant="outline"
                className={TAP_CLASS}
                disabled={morning.swapping}
                onClick={() => {
                  morning.swap(priority.key);
                  onClose();
                }}
              >
                Swap
              </Button>
            )}
          </>
        ) : undefined
      }
    >
      {priority && (
        <Facts
          rows={[
            ["Why it is here", priority.why],
            ...(priority.nextStep ? [["Next step", priority.nextStep] as [string, string]] : []),
            ...(next ? [["Swap brings in", next.title] as [string, string]] : []),
          ]}
        />
      )}
      {shown?.kind === "waiting" && (
        <WaitingList
          morning={morning}
          open={panel?.open ?? false}
          drafts={drafts}
          sends={sends}
          onDraft={(key, text) => setDrafts((all) => ({ ...all, [key]: text }))}
          onSend={send}
          onOpen={onOpen}
          onClose={onClose}
        />
      )}
      {shown?.kind === "down" && (
        <>
          <ListSection>
            {lines?.down.map((service) => {
              const line = downLine([service]);
              return <ListRow key={service.id} flush wrap title={line.title} description={line.description} />;
            })}
          </ListSection>
          <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={() => onOpen({ kind: "homelab" })}>
            Open Homelab
          </Button>
        </>
      )}
      {shown?.kind === "missed" && lines && (
        <>
          {lines.brief.stuck.length + lines.brief.failedWithoutCard.length > 0 && (
            <ListSection title="Failed">
              {lines.brief.stuck.map((card) => (
                <ListRow
                  key={card.id}
                  flush
                  wrap
                  title={card.title}
                  description={card.question ?? card.next}
                  meta={card.updated_at ? ago(card.updated_at, morning.now) : undefined}
                  onClick={() => onOpen(stuckPage(card))}
                />
              ))}
              {lines.brief.failedWithoutCard.map((job) => (
                <ListRow
                  key={job.job_id}
                  flush
                  wrap
                  title={job.title}
                  description={morning.failReasons.get(job.job_id) ?? failedWord(job)}
                  meta={ago(job.finished_at, morning.now)}
                  onClick={() => onOpen({ kind: "job", id: job.job_id })}
                />
              ))}
            </ListSection>
          )}
          {lines.brief.shipped.length > 0 && (
            <ListSection title="Went live">
              {lines.brief.shipped.map((card) => (
                <ListRow
                  key={card.id}
                  flush
                  wrap
                  title={card.title}
                  description={card.repo ?? undefined}
                  meta={card.done_at ? ago(card.done_at, morning.now) : undefined}
                  onClick={() => onOpen({ kind: "card", card })}
                />
              ))}
            </ListSection>
          )}
          {digest && digest.lines.length > 0 && (
            <section aria-label="Sazed on its own" className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <SectionHead title="Sazed on its own" />
                <p className="px-0.5 text-caption text-muted-foreground">Today and yesterday. Fine marks a line as seen.</p>
              </div>
              <DigestList lines={digest.lines} note={note} onFine={fine} />
            </section>
          )}
        </>
      )}
      {shown?.kind === "stale" && morning.sessionHealth && (
        <StaleBanner health={morning.sessionHealth} cards={morning.cards} projects={morning.projects} />
      )}
      {shown?.kind === "dated" && (
        <ListSection>
          {lines?.dated.map((event) => (
            <ListRow
              key={event.id}
              flush
              wrap
              title={`${event.clock} ${event.title}`}
              description={event.place ?? undefined}
              onClick={() => onOpen({ kind: "calendar" })}
            />
          ))}
        </ListSection>
      )}
    </DetailPanel>
  );
}

interface WaitingListProps {
  morning: Morning;
  open: boolean;
  drafts: Record<string, string>;
  sends: Record<string, Send>;
  onDraft: (key: string, text: string) => void;
  onSend: (item: Waiting, text: string, alone: boolean) => void;
  onOpen: Open;
  onClose: () => void;
}

function WaitingList({ morning, open, drafts, sends, onDraft, onSend, onOpen, onClose }: WaitingListProps) {
  const waiting = morning.lines?.waiting ?? [];
  const asked = waiting.filter((w) => w.kind !== "held");
  const holds = waiting.some((w) => w.kind === "held");
  const [hadHeld, setHadHeld] = useState(holds);
  if (holds && !hadHeld) setHadHeld(true);
  const settling = useSettleWhen(
    JSON.stringify([open, waiting.length, asked.map((item) => [questionKey(item), typeof sends[questionKey(item)]])])
  );
  const guard = settling ? "pointer-events-none" : undefined;

  return (
    <>
      {asked.map((item) => {
        const key = questionKey(item);
        return (
          <WaitingItem
            key={key}
            waiting={item}
            named={waiting.length > 1}
            draft={drafts[key] ?? ""}
            send={sends[key]}
            guard={guard}
            onDraft={(text) => onDraft(key, text)}
            onOpen={onOpen}
            onSend={(text) => onSend(item, text, waiting.length === 1)}
            onDone={() => {
              morning.refresh();
              if (waiting.length === 1) onClose();
            }}
          />
        );
      })}
      {hadHeld && (
        <div className={cn("contents", guard)}>
          <HeldActions onCount={morning.refresh} />
        </div>
      )}
    </>
  );
}

interface WaitingItemProps {
  waiting: Waiting;
  named: boolean;
  draft: string;
  send: Send | undefined;
  guard: string | undefined;
  onDraft: (text: string) => void;
  onOpen: Open;
  onSend: (text: string) => void;
  onDone: () => void;
}

function WaitingItem({ waiting, named, draft, send, guard, onDraft, onOpen, onSend, onDone }: WaitingItemProps) {
  return (
    <section className="flex flex-col gap-2.5 not-first:border-t not-first:border-line not-first:pt-4">
      {named && <p className="text-meta text-muted-foreground">{waitingFrom(waiting)}</p>}
      <p className="text-body font-medium wrap-anywhere text-ink">{waitingTitle(waiting)}</p>
      {waiting.kind === "confirmations" && (
        <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={() => onOpen({ kind: "conversation" })}>
          Open the conversation
        </Button>
      )}
      {waiting.kind === "question" && waiting.ask.reply === "session" && <OpenSession ask={waiting.ask} onOpen={onOpen} />}
      {waiting.kind === "question" && waiting.ask.reply !== "session" && (
        <CardReply
          ask={waiting.ask}
          draft={draft}
          send={send}
          guard={guard}
          onDraft={onDraft}
          onOpen={onOpen}
          onSend={onSend}
          onDone={onDone}
        />
      )}
    </section>
  );
}

type Ask = Extract<Waiting, { kind: "question" }>["ask"];

function OpenSession({ ask, onOpen }: { ask: Extract<Ask, { reply: "session" }>; onOpen: Open }) {
  return (
    <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={() => onOpen({ kind: "session", session: ask.session })}>
      Open the session
    </Button>
  );
}

interface CardReplyProps {
  ask: Exclude<Ask, { reply: "session" }>;
  draft: string;
  send: Send | undefined;
  guard: string | undefined;
  onDraft: (text: string) => void;
  onOpen: Open;
  onSend: (text: string) => void;
  onDone: () => void;
}

function CardReply({ ask, draft, send, guard, onDraft, onOpen, onSend, onDone }: CardReplyProps) {
  const { card } = ask;
  const sheet = askSheet(ask);
  const plan = dispatchPlan(card);

  if (sheet === "plan" && plan) {
    return (
      <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={() => onOpen({ kind: "dispatch", plan })}>
        Open the plan
      </Button>
    );
  }
  if (sheet === "answer" && card.actions.some((a) => a.id === "answer")) {
    const sending = send === "sending";
    const choices = card.choices ?? [];
    return (
      <>
        {typeof send === "object" && (
          <Note tone="err" lead={send.lead} role="alert" className="wrap-anywhere">
            {send.words}
          </Note>
        )}
        {choices.length > 0 && <Choices choices={choices} busy={sending} onPick={onSend} />}
        <Textarea
          aria-label={`Your answer to: ${waitingTitle({ kind: "question", id: ask.id, ask })}`}
          placeholder={choices.length > 0 ? OR_YOUR_WAY : "Your answer"}
          value={draft}
          onChange={(e) => onDraft(e.target.value)}
        />
        <Button
          className={`${TAP_CLASS} self-start`}
          disabled={draft.trim() === "" || sending}
          onClick={() => onSend(draft.trim())}
        >
          {sending ? "Sending…" : "Send answer"}
        </Button>
      </>
    );
  }
  if (card.actions.length > 0) {
    return <CardActions cardId={card.id} actions={card.actions} onDone={onDone} className={guard} touch />;
  }
  if (card.job_id) {
    const id = card.job_id;
    return (
      <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={() => onOpen({ kind: "job", id })}>
        Open the job
      </Button>
    );
  }
  return (
    <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={() => onOpen({ kind: "card", card })}>
      Open the card
    </Button>
  );
}
