import { useState } from "react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { Facts, ListRow, ListSection, Note } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StaleBanner } from "@/features/home/SessionHealth";
import { ago } from "@/features/home/summary";

import { datedDetail, downLine, missedLine, sinceText, waitingFrom, waitingLine, waitingTitle, type Priority, type Waiting } from "./model";
import { TAP_CLASS } from "./rows";
import type { Morning, Reply } from "./useMorning";

export type Panel =
  | { kind: "priority"; index: number }
  | { kind: "waiting" }
  | { kind: "down" }
  | { kind: "missed" }
  | { kind: "dated" }
  | { kind: "stale" }
  | { kind: "place"; title: string; place: string };

export type OpenPanel = (panel: Panel) => void;

export const PLACE: Record<Priority["kind"], string> = { task: "the task", event: "the calendar", card: "the card" };

interface MorningPanelProps {
  morning: Morning;
  panel: { panel: Panel; open: boolean } | null;
  onOpen: OpenPanel;
  onClose: () => void;
}

function heading(panel: Panel, morning: Morning): { title: string; description?: string } {
  const { lines } = morning;
  if (panel.kind === "place") return { title: panel.title };
  if (panel.kind === "priority") return { title: morning.priorities[panel.index]?.title ?? "" };
  if (!lines) return { title: "" };
  if (panel.kind === "stale") return { title: "Cards with no session" };
  if (panel.kind === "missed") return { title: missedLine(lines.brief).title, description: sinceText(morning.since, morning.now) };
  if (panel.kind === "dated") return { title: "Today" };
  if (panel.kind === "down") return { title: lines.down.length ? downLine(lines.down).title : "All services are up" };
  if (lines.waiting.length === 0) return { title: "Nothing waits for you" };
  return { title: lines.waiting.length === 1 ? waitingFrom(lines.waiting[0]) : waitingLine(lines.waiting).title };
}

export function MorningPanel({ morning, panel, onOpen, onClose }: MorningPanelProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const shown = panel?.panel;
  const priority = shown?.kind === "priority" ? morning.priorities[shown.index] : undefined;
  const head = shown ? heading(shown, morning) : { title: "" };
  const { lines, next } = morning;
  const toPlace = (title: string, place: string) => onOpen({ kind: "place", title, place });

  return (
    <DetailPanel
      open={panel?.open ?? false}
      title={head.title}
      description={head.description}
      onClose={onClose}
      footer={
        priority && shown?.kind === "priority" ? (
          <>
            <Button className={TAP_CLASS} onClick={() => toPlace(priority.title, PLACE[priority.kind])}>
              Open {PLACE[priority.kind]}
            </Button>
            {next && (
              <Button
                variant="outline"
                className={TAP_CLASS}
                onClick={() => {
                  morning.swap(shown.index);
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
      {shown?.kind === "place" && <Note lead="Mockup.">On the real page this opens {shown.place}.</Note>}
      {priority && (
        <Facts
          rows={[
            ["Why it is here", priority.why],
            ...(priority.nextStep ? [["Next step", priority.nextStep] as [string, string]] : []),
            ...(next ? [["Swap brings in", next.title] as [string, string]] : []),
          ]}
        />
      )}
      {shown?.kind === "waiting" &&
        lines?.waiting.map((waiting) => (
          <WaitingItem
            key={waiting.id}
            waiting={waiting}
            named={lines.waiting.length > 1}
            draft={drafts[waiting.id] ?? ""}
            onDraft={(text) => setDrafts((all) => ({ ...all, [waiting.id]: text }))}
            onOpenSession={() => toPlace(waitingFrom(waiting), "the session")}
            onReply={async (reply) => {
              await morning.answer(waiting, reply);
              if (lines.waiting.length === 1) onClose();
            }}
          />
        ))}
      {shown?.kind === "down" && (
        <>
          <ListSection>
            {lines?.down.map((service) => {
              const line = downLine([service]);
              return <ListRow key={service.id} flush wrap title={line.title} description={line.description} />;
            })}
          </ListSection>
          <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={() => toPlace("Homelab", "Homelab")}>
            Open Homelab
          </Button>
        </>
      )}
      {shown?.kind === "missed" && lines && (
        <>
          {lines.brief.failedWithoutCard.length > 0 && (
            <ListSection title="Failed">
              {lines.brief.failedWithoutCard.map((job) => (
                <ListRow
                  key={job.job_id}
                  flush
                  title={job.title}
                  description={morning.failReasons.get(job.job_id) ?? "No reason was saved."}
                  meta={ago(job.finished_at, morning.now)}
                  onClick={() => toPlace(job.title, "the job, with what went wrong")}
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
                  title={card.title}
                  description={card.repo ?? undefined}
                  meta={card.done_at ? ago(card.done_at, morning.now) : undefined}
                  onClick={() => toPlace(card.title, "the card")}
                />
              ))}
            </ListSection>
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
              description={datedDetail(event) || undefined}
              onClick={() => toPlace(event.title, "the calendar")}
            />
          ))}
        </ListSection>
      )}
    </DetailPanel>
  );
}

interface WaitingItemProps {
  waiting: Waiting;
  named: boolean;
  draft: string;
  onDraft: (text: string) => void;
  onOpenSession: () => void;
  onReply: (reply: Reply) => Promise<void>;
}

function WaitingItem({ waiting, named, draft, onDraft, onOpenSession, onReply }: WaitingItemProps) {
  const [sending, setSending] = useState<Reply["kind"] | null>(null);
  const [failed, setFailed] = useState(false);
  const reply = (next: Reply) => {
    if (sending) return;
    setSending(next.kind);
    setFailed(false);
    onReply(next).catch(() => {
      setSending(null);
      setFailed(true);
    });
  };
  const inTerminal = waiting.kind === "question" && waiting.ask.reply === "session";

  return (
    <section className="flex flex-col gap-2.5 not-first:border-t not-first:border-line not-first:pt-4">
      {named && <p className="text-meta text-muted-foreground">{waitingFrom(waiting)}</p>}
      <p className="text-body font-medium wrap-anywhere text-ink">{waitingTitle(waiting)}</p>
      {waiting.kind === "held" && <p className="text-meta text-ink-2">{waiting.held.reason}</p>}
      {failed && (
        <Note tone="err" lead="That wasn't sent." role="alert">
          Sazed didn't answer. Try again.
        </Note>
      )}
      {inTerminal ? (
        <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={onOpenSession}>
          Open the session
        </Button>
      ) : waiting.kind === "held" ? (
        <div className="flex gap-2">
          <Button className={TAP_CLASS} disabled={sending !== null} onClick={() => reply({ kind: "approve" })}>
            {sending === "approve" ? "Sending…" : "Yes, do it"}
          </Button>
          <Button variant="outline" className={TAP_CLASS} disabled={sending !== null} onClick={() => reply({ kind: "decline" })}>
            {sending === "decline" ? "Sending…" : "No, don't"}
          </Button>
        </div>
      ) : (
        <>
          <Textarea
            aria-label={`Your answer to: ${waitingTitle(waiting)}`}
            placeholder="Your answer"
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
          />
          <Button
            className={`${TAP_CLASS} self-start`}
            disabled={draft.trim() === "" || sending !== null}
            onClick={() => reply({ kind: "answer", text: draft.trim() })}
          >
            {sending ? "Sending…" : "Send answer"}
          </Button>
        </>
      )}
    </section>
  );
}
