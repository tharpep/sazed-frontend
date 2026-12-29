import { useState } from "react";

import type { NeedsCard } from "@/api/command";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Facts, ListRow, ListSection, Note, SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { CardActions } from "./CardActions";
import { DigestList } from "./DigestList";
import { HeldActions } from "./HeldActions";
import { downLine, missedLine, missedSince, waitingFrom, waitingLine, waitingTitle, type Waiting } from "./morning";
import { TAP_CLASS } from "./MorningRows";
import { dispatchPlan } from "./NeedsYou";
import { askSheet, failedWord, stuckTarget } from "./phoneBrief";
import { StaleBanner } from "./SessionHealth";
import { ago } from "./summary";
import { PLACE, priorityPage, type Open, type Panel, type Target } from "./targets";
import type { Morning } from "./useMorning";

interface MorningPanelProps {
  morning: Morning;
  panel: { panel: Panel; open: boolean } | null;
  onOpen: Open;
  onClose: () => void;
}

function heading(panel: Panel, morning: Morning): { title: string; description?: string } {
  const { lines } = morning;
  if (!lines) return { title: "" };
  if (panel.kind === "priority") return { title: lines.candidates.find((c) => c.key === panel.key)?.title ?? "Done" };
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
  if (lines.waiting.length === 0) return { title: "Nothing waits for you" };
  return { title: lines.waiting.length === 1 ? waitingFrom(lines.waiting[0]) : waitingLine(lines.waiting).title };
}

function stuckPage(card: NeedsCard): Target {
  const plan = dispatchPlan(card);
  const target = stuckTarget(card);
  if (target === "job") return { kind: "job", id: card.job_id! };
  return target === "plan" && plan ? { kind: "dispatch", plan } : { kind: "card", card };
}

export function MorningPanel({ morning, panel, onOpen, onClose }: MorningPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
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
          drafts={drafts}
          onDraft={(id, text) => setDrafts((all) => ({ ...all, [id]: text }))}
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
  drafts: Record<string, string>;
  onDraft: (id: string, text: string) => void;
  onOpen: Open;
  onClose: () => void;
}

function WaitingList({ morning, drafts, onDraft, onOpen, onClose }: WaitingListProps) {
  const waiting = morning.lines?.waiting ?? [];
  const holds = waiting.some((w) => w.kind === "held");
  const [hadHeld, setHadHeld] = useState(holds);
  if (holds && !hadHeld) setHadHeld(true);

  return (
    <>
      {waiting
        .filter((w) => w.kind !== "held")
        .map((item) => (
          <WaitingItem
            key={item.id}
            waiting={item}
            named={waiting.length > 1}
            draft={drafts[item.id] ?? ""}
            onDraft={(text) => onDraft(item.id, text)}
            onOpen={onOpen}
            onAnswer={async (text) => {
              await morning.answer(item, text);
              if (waiting.length === 1) onClose();
            }}
            onDone={() => {
              morning.refresh();
              if (waiting.length === 1) onClose();
            }}
          />
        ))}
      {hadHeld && <HeldActions onCount={morning.refresh} />}
    </>
  );
}

interface WaitingItemProps {
  waiting: Waiting;
  named: boolean;
  draft: string;
  onDraft: (text: string) => void;
  onOpen: Open;
  onAnswer: (text: string) => Promise<void>;
  onDone: () => void;
}

function WaitingItem({ waiting, named, draft, onDraft, onOpen, onAnswer, onDone }: WaitingItemProps) {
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
        <CardReply ask={waiting.ask} draft={draft} onDraft={onDraft} onOpen={onOpen} onAnswer={onAnswer} onDone={onDone} />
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
  onDraft: (text: string) => void;
  onOpen: Open;
  onAnswer: (text: string) => Promise<void>;
  onDone: () => void;
}

function CardReply({ ask, draft, onDraft, onOpen, onAnswer, onDone }: CardReplyProps) {
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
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
    const send = () => {
      if (sending) return;
      setSending(true);
      setFailed(false);
      onAnswer(draft.trim()).catch(() => {
        setSending(false);
        setFailed(true);
      });
    };
    return (
      <>
        {failed && (
          <Note tone="err" lead="That wasn't sent." role="alert">
            Sazed didn't answer. Try again.
          </Note>
        )}
        <Textarea
          aria-label={`Your answer to: ${waitingTitle({ kind: "question", id: ask.id, ask })}`}
          placeholder="Your answer"
          value={draft}
          onChange={(e) => onDraft(e.target.value)}
        />
        <Button className={`${TAP_CLASS} self-start`} disabled={draft.trim() === "" || sending} onClick={send}>
          {sending ? "Sending…" : "Send answer"}
        </Button>
      </>
    );
  }
  if (card.actions.length > 0) return <CardActions cardId={card.id} actions={card.actions} onDone={onDone} touch />;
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
