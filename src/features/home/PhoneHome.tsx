import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Plus } from "lucide-react";

import { getActivitySummary } from "@/api/activity";
import { COMMAND_POLL_MS, getCommand, type CommandSummary, type DoneJob, type NeedsCard, type WorkingJob } from "@/api/command";
import { listNotes, type Note } from "@/api/notes";
import type { ProjectCard } from "@/api/projects";
import { ApiError } from "@/api/client";
import { getDigest, markFine, type Digest, type DigestLine } from "@/api/record";
import type { Session } from "@/api/sessions";
import { CaptureSheet } from "@/components/shell/CaptureSheet";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { ListMore, ListRow, ListSection, Note as Notice, SectionHead } from "@/components/system";
import { toneDot, type Tone } from "@/components/system/tone";
import { Button } from "@/components/ui/button";
import { CardSheet, openCardSheet } from "@/features/backlog/CardSheet";
import { openMainConversation } from "@/features/chat/openSession";
import { JobSheet } from "@/features/jobs/JobSheet";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";
import { cn } from "@/lib/utils";

import { AgentStepsSheet } from "./AgentSteps";
import { buildBrief, type Ask, type Waiting } from "./brief";
import { CardActions } from "./CardActions";
import { MoreLink } from "./Group";
import { HeldActions } from "./HeldActions";
import { TodayLine } from "./HomeSide";
import {
  briefLine,
  briefTitle,
  briefTone,
  canMarkFine,
  groupLines,
  lineDescription,
  lineTitle,
  lineTone,
  withFine,
  withoutFine,
} from "./digest";
import { goTo, openDispatch } from "./homeNav";
import { useBoardCards, useToday } from "./homePolls";
import { dispatchPlan } from "./NeedsYou";
import {
  ASK_NOTE,
  askBody,
  askSheet,
  askTotal,
  confirmationsTitle,
  countsLine,
  failedWord,
  foldAsks,
  nothingNew as isNothingNew,
  nothingNewLine,
  prLink,
  shippedTitle,
  shownAt,
  steadySessions,
  sinceNote,
  stuckCount,
  stuckTarget,
  waitingLine,
} from "./phoneBrief";
import { heardOf, isWarn, sessionTitle, span, statusWord } from "./sessions";
import { clock } from "./steps";
import { ago } from "./summary";
import { useLastLooked } from "./useLastLooked";

const RUNS_SHOWN = 3;
const SIDE_POLL_MS = 60_000;
const NOTES_SHOWN = 3;
const DIGEST_DAYS = 2;
const TAP = "h-11 desk:h-7";
const DIGEST_TITLE = "Sazed on its own";
const DIGEST_NOTE = "Today and yesterday. Fine marks a line as seen.";

type Panel =
  | { kind: "ask"; ask: Ask }
  | { kind: "stuck"; stuck: NeedsCard[]; failed: DoneJob[] }
  | { kind: "shipped"; cards: ProjectCard[] }
  | { kind: "waiting"; waiting: Waiting }
  | { kind: "digest" };

type FineNote = "failed" | "conflict";

type Run = { kind: "job"; job: WorkingJob } | { kind: "session"; session: Session };

function Dot({ tone }: { tone: Tone }) {
  return <span aria-hidden="true" className={cn("size-2 rounded-full", toneDot[tone])} />;
}

function Spinner({ queued }: { queued: boolean }) {
  return queued ? (
    <span aria-hidden="true" className="size-[9px] rounded-full border-[1.5px] border-dashed border-muted" />
  ) : (
    <span
      aria-hidden="true"
      className="size-[11px] animate-spin rounded-full border-[1.5px] border-line border-t-ink motion-reduce:animate-none"
    />
  );
}

function OneLine({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("block truncate", className)}>{children}</span>;
}

function Head({ title, count, note, action }: { title: string; count?: number; note?: string; action?: ReactNode }) {
  return (
    <div className="flex h-6 min-w-0 items-center gap-2">
      <SectionHead title={title} count={count} className="flex-none" />
      {note && <span className="min-w-0 truncate text-caption text-muted">{note}</span>}
      {action && <span className="ml-auto flex-none">{action}</span>}
    </div>
  );
}

function jobLine(job: WorkingJob): string {
  if (job.kind === "dispatch" && job.line) return job.line;
  return job.steps[0] ?? [job.repo, job.plan && `plan ${job.plan}`].filter(Boolean).join(" · ");
}

export function PhoneHome() {
  const [loaded, setLoaded] = useState<{ command: CommandSummary; askedAt: number } | null>(null);
  const command = loaded?.command ?? null;
  const [commandError, setCommandError] = useState(false);
  const [pending, setPending] = useState(0);
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [boardCards, fetchBoardCards, cardsAskedAt] = useBoardCards();
  const today = useToday();
  const { sinceEpochMs, marked } = useLastLooked(shownAt(loaded?.askedAt ?? null, cardsAskedAt));
  const [asksOpen, setAsksOpen] = useState(false);
  const [allRuns, setAllRuns] = useState(false);
  const [panel, setPanel] = useState<{ panel: Panel; open: boolean } | null>(null);
  const [openJob, setOpenJob] = useState<string | null>(null);
  const [openAgent, setOpenAgent] = useState<{ session: string; agent: string | null } | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [digest, setDigest] = useState<Digest | null>(null);
  const [fineNote, setFineNote] = useState<FineNote | null>(null);
  const marks = useRef({ inflight: 0, version: 0, conflicted: false });

  const loadCommand = useCallback(() => {
    const askedAt = Date.now();
    getCommand()
      .then((c) => {
        setLoaded((prev) => (prev && prev.askedAt > askedAt ? prev : { command: c, askedAt }));
        setCommandError(false);
      })
      .catch(() => setCommandError(true));
  }, []);
  const loadPending = useCallback(() => {
    getActivitySummary().then(
      (s) => setPending(s.now.approvals_pending),
      () => undefined
    );
  }, []);
  const loadNotes = useCallback(() => {
    listNotes({ limit: NOTES_SHOWN }).then(
      (r) => setNotes(r.notes),
      () => undefined
    );
  }, []);
  const loadDigest = useCallback(() => {
    const sentAt = marks.current.version;
    getDigest(DIGEST_DAYS).then(
      (d) => marks.current.inflight === 0 && marks.current.version === sentAt && setDigest(d),
      () => undefined
    );
  }, []);
  const refreshAll = useCallback(() => {
    loadCommand();
    fetchBoardCards();
  }, [loadCommand, fetchBoardCards]);

  useVisiblePoll(loadCommand, COMMAND_POLL_MS);
  useVisiblePoll(loadPending, SIDE_POLL_MS);
  useVisiblePoll(loadNotes, SIDE_POLL_MS);
  useVisiblePoll(loadDigest, SIDE_POLL_MS);

  const brief = useMemo(
    () => (command ? buildBrief(command, boardCards ?? [], sinceEpochMs) : null),
    [command, boardCards, sinceEpochMs]
  );
  const sessions = command?.sessions;
  const runs: Run[] = useMemo(
    () => [
      ...(command?.working ?? []).map((job): Run => ({ kind: "job", job })),
      ...steadySessions(sessions ?? []).map((session): Run => ({ kind: "session", session })),
    ],
    [command?.working, sessions]
  );
  const sheetCards = useMemo(
    () => [...(command?.plans_to_approve ?? []), ...(boardCards ?? [])],
    [command?.plans_to_approve, boardCards]
  );

  const now = Date.now();
  const asking = brief ? askTotal(brief, pending) : 0;
  const stuck = brief ? stuckCount(brief) : 0;
  const folded = foldAsks(brief?.asks ?? [], asksOpen);
  const unreviewed = digest?.unreviewed ?? 0;
  const digestLine = digest ? briefLine(digest.lines) : null;
  const nothingNew = isNothingNew(brief, pending, unreviewed);

  const show = (next: Panel) => {
    setFineNote(null);
    setPanel({ panel: next, open: true });
  };
  const fine = (line: DigestLine) => {
    const m = marks.current;
    setFineNote(null);
    m.inflight += 1;
    m.version += 1;
    setDigest((d) => d && withFine(d, line.id));
    markFine(line.id)
      .catch((err: unknown) => {
        const conflict = err instanceof ApiError && (err.status === 409 || err.status === 404);
        m.conflicted ||= conflict;
        setDigest((d) => d && withoutFine(d, line.id));
        setFineNote(conflict ? "conflict" : "failed");
      })
      .finally(() => {
        m.inflight -= 1;
        m.version += 1;
        if (m.inflight === 0 && m.conflicted) {
          m.conflicted = false;
          loadDigest();
        }
      });
  };
  const close = () => setPanel((p) => p && { ...p, open: false });
  const leave = (then: () => void) => {
    close();
    then();
  };
  const openSession = (s: Session) =>
    s.card ? openCardSheet({ id: s.card.id, kind: "item", job_id: null }) : setOpenAgent({ session: s.session_id, agent: null });
  const openAsk = (ask: Ask) => {
    if (askSheet(ask) === "job" && ask.reply !== "session" && ask.card.job_id) setOpenJob(ask.card.job_id);
    else show({ kind: "ask", ask });
  };
  const openStuck = (card: NeedsCard) => {
    const target = stuckTarget(card);
    const plan = dispatchPlan(card);
    if (target === "job") leave(() => setOpenJob(card.job_id!));
    else if (target === "plan" && plan) leave(() => openDispatch(plan));
    else if (target === "card") leave(() => openCardSheet(card));
  };
  const answered = () => {
    close();
    loadCommand();
  };

  const shown = panel?.panel;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="flex flex-col gap-4 px-4 pt-3 pb-6">
        <p className="font-mono text-meta text-muted">
          {command ? countsLine(runs.length, asking) : commandError ? "Couldn't reach Sazed's board." : "Loading…"}
        </p>

        <HeldActions layout="phone" />

        <section className="flex flex-col gap-1">
          <Head title="Since you last looked" note={sinceNote(sinceEpochMs, marked, now)} />
          {nothingNew && (
            <p className="rounded-lg border border-line bg-surface px-3 py-2.5 text-meta text-ink-2">
              {nothingNewLine(sinceEpochMs, marked, now)}
            </p>
          )}
          {brief && !nothingNew && (
            <ListSection>
              {folded.rows.map((ask) => (
                <ListRow
                  key={ask.id}
                  leading={<Dot tone="warn" />}
                  title={ask.title}
                  description={<OneLine>{askBody(ask)}</OneLine>}
                  onClick={() => openAsk(ask)}
                  action={
                    askSheet(ask) === "answer" ? (
                      <Button size="sm" className={cn(TAP, "px-3.5")} onClick={() => openAsk(ask)}>
                        Answer
                      </Button>
                    ) : undefined
                  }
                />
              ))}
              {folded.hidden > 0 && <ListMore count={folded.hidden} onClick={() => setAsksOpen(true)} />}
              {pending > 0 && (
                <ListRow
                  leading={<Dot tone="warn" />}
                  title={confirmationsTitle(pending)}
                  description="Answer them in the conversation."
                  onClick={() => void openMainConversation()}
                />
              )}
              {stuck > 0 && (
                <ListRow
                  leading={<Dot tone="err" />}
                  title={`${stuck} failed or stuck`}
                  description={<OneLine>{(brief.stuck[0] ?? brief.failedWithoutCard[0]).title}</OneLine>}
                  meta="Failed"
                  onClick={() => show({ kind: "stuck", stuck: brief.stuck, failed: brief.failedWithoutCard })}
                />
              )}
              {digest && digest.unreviewed > 0 && (
                <ListRow
                  leading={<Dot tone={briefTone(digest.lines)} />}
                  title={digestLine ? briefTitle(digest.lines) : `${digest.unreviewed} to review`}
                  description={digestLine && <OneLine>{lineTitle(digestLine)}</OneLine>}
                  meta="To review"
                  onClick={() => show({ kind: "digest" })}
                />
              )}
              {brief.shipped.length > 0 && (
                <ListRow
                  leading={<Dot tone="ok" />}
                  title={shippedTitle(brief.shipped.length, sinceEpochMs, now)}
                  description={<OneLine>{brief.shipped[0].title}</OneLine>}
                  meta="Shipped"
                  onClick={() => show({ kind: "shipped", cards: brief.shipped })}
                />
              )}
              {brief.waitingCount > 0 && (
                <ListRow
                  leading={<Dot tone="neutral" />}
                  title={`${brief.waitingCount} waiting`}
                  description={<OneLine>{waitingLine(brief.waiting)}</OneLine>}
                  meta="Waiting"
                  onClick={() => show({ kind: "waiting", waiting: brief.waiting })}
                />
              )}
            </ListSection>
          )}
        </section>

        <section className="flex flex-col gap-1">
          <Head
            title="Working"
            count={command ? runs.length : undefined}
            action={
              runs.length > RUNS_SHOWN && (
                <MoreLink onClick={() => setAllRuns((all) => !all)}>{allRuns ? "Show fewer" : "View all"}</MoreLink>
              )
            }
          />
          {runs.length > 0 && (
            <ListSection>
              {(allRuns ? runs : runs.slice(0, RUNS_SHOWN)).map((run) => {
                if (run.kind === "job") {
                  const { job } = run;
                  const open = job.job_id ? () => setOpenJob(job.job_id!) : job.plan ? () => openDispatch(job.plan!) : undefined;
                  return (
                    <ListRow
                      key={job.job_id ?? `${job.plan}:${job.task}`}
                      leading={<Spinner queued={job.status === "queued"} />}
                      title={job.title}
                      description={<OneLine>{jobLine(job)}</OneLine>}
                      meta={<span className="font-mono">{job.status === "queued" ? "queued" : clock(job.elapsed_s)}</span>}
                      onClick={open}
                    />
                  );
                }
                const { session } = run;
                const quiet = isWarn(session.status);
                const heard = heardOf(session.last_heard_at, session.status);
                return (
                  <ListRow
                    key={session.session_id}
                    leading={quiet ? <Dot tone="warn" /> : <Spinner queued={false} />}
                    title={sessionTitle(session)}
                    description={
                      quiet ? (
                        <OneLine className="text-warn">
                          {statusWord(session.status)} · {heard.text}
                        </OneLine>
                      ) : (
                        <OneLine>{session.doing ?? heard.text}</OneLine>
                      )
                    }
                    meta={<span className="font-mono">{span(session.started_at)}</span>}
                    onClick={() => openSession(session)}
                  />
                );
              })}
            </ListSection>
          )}
        </section>

        <section className="flex flex-col gap-1">
          <Head
            title="Notes"
            action={
              <Button
                variant="ghost"
                className={cn("-my-2.5 gap-1 px-2 text-meta text-ink desk:my-0", TAP)}
                onClick={() => setCaptureOpen(true)}
              >
                <Plus aria-hidden="true" />
                New note
              </Button>
            }
          />
          {notes && notes.length > 0 && (
            <ListSection>
              {notes.map((n) => (
                <Button
                  key={n.path}
                  variant="ghost"
                  className="h-11 w-full justify-start gap-2 rounded-none px-3 font-normal text-ink"
                  onClick={() => goTo({ hub: "library", view: "notes" })}
                >
                  <span className="min-w-0 flex-1 truncate text-left">{n.title}</span>
                  <span className="flex-none text-caption text-muted">{ago(n.time)}</span>
                </Button>
              ))}
            </ListSection>
          )}
        </section>

        <TodayLine today={today} />
      </div>

      <DetailPanel
        open={panel?.open ?? false}
        title={shown && panelTitle(shown, sinceEpochMs, now)}
        description={shown?.kind === "ask" ? ASK_NOTE[askSheet(shown.ask)] : shown?.kind === "digest" ? DIGEST_NOTE : undefined}
        onClose={close}
        footer={shown?.kind === "ask" ? <AskFooter ask={shown.ask} onAnswered={answered} onLeave={leave} onOpenSession={openSession} /> : undefined}
      >
        {shown?.kind === "ask" && (
          <p className="text-body font-medium [overflow-wrap:anywhere] text-ink">
            {askBody(shown.ask)}
          </p>
        )}
        {shown?.kind === "stuck" && (
          <ListSection>
            {shown.stuck.map((card) => (
              <ListRow
                key={card.id}
                leading={<Dot tone="err" />}
                title={card.title}
                description={card.question ?? card.next}
                meta={card.updated_at ? ago(card.updated_at) : undefined}
                onClick={() => openStuck(card)}
              />
            ))}
            {shown.failed.map((job) => (
              <ListRow
                key={job.job_id}
                leading={<Dot tone="err" />}
                title={job.title}
                description={failedWord(job)}
                meta={ago(job.finished_at)}
                onClick={() => leave(() => setOpenJob(job.job_id))}
              />
            ))}
          </ListSection>
        )}
        {shown?.kind === "shipped" && (
          <ListSection>
            {shown.cards.map((card) => (
              <ListRow
                key={card.id}
                leading={<Dot tone="ok" />}
                title={card.title}
                description={card.repo ?? undefined}
                meta={card.done_at ? ago(card.done_at) : undefined}
                onClick={() => leave(() => openCardSheet(card))}
              />
            ))}
          </ListSection>
        )}
        {shown?.kind === "waiting" && <WaitingList waiting={shown.waiting} onLeave={leave} />}
        {shown?.kind === "digest" && digest && <DigestList lines={digest.lines} note={fineNote} onFine={fine} />}
      </DetailPanel>

      <JobSheet jobId={openJob} onClose={() => setOpenJob(null)} onChanged={loadCommand} onOpenJob={setOpenJob} />
      <CardSheet view="home:home" cards={sheetCards} sessions={sessions} onChanged={refreshAll} />
      <AgentStepsSheet open={openAgent} onClose={() => setOpenAgent(null)} />
      <CaptureSheet open={captureOpen} onOpenChange={setCaptureOpen} />
    </div>
  );
}

function panelTitle(panel: Panel, sinceEpochMs: number, now: number): string {
  if (panel.kind === "ask") return panel.ask.title;
  if (panel.kind === "stuck") return `${panel.stuck.length + panel.failed.length} failed or stuck`;
  if (panel.kind === "digest") return DIGEST_TITLE;
  if (panel.kind === "shipped") return shippedTitle(panel.cards.length, sinceEpochMs, now);
  return "Waiting";
}

interface AskFooterProps {
  ask: Ask;
  onAnswered: () => void;
  onLeave: (then: () => void) => void;
  onOpenSession: (session: Session) => void;
}

function AskFooter({ ask, onAnswered, onLeave, onOpenSession }: AskFooterProps) {
  if (ask.reply === "session") {
    return (
      <Button variant="outline" className="h-11 flex-1" onClick={() => onLeave(() => onOpenSession(ask.session))}>
        Open the session
      </Button>
    );
  }
  const sheet = askSheet(ask);
  if (sheet === "plan") {
    const plan = dispatchPlan(ask.card);
    return plan ? (
      <Button variant="outline" className="h-11 flex-1" onClick={() => onLeave(() => openDispatch(plan))}>
        Open the plan
      </Button>
    ) : null;
  }
  return (
    <CardActions
      key={ask.id}
      cardId={ask.card.id}
      actions={ask.card.actions}
      onDone={onAnswered}
      openText={sheet === "answer" ? "answer" : null}
      touch
      className="w-full"
    />
  );
}

function WaitingList({ waiting, onLeave }: { waiting: Waiting; onLeave: (then: () => void) => void }) {
  return (
    <>
      {waiting.readyToMerge.length > 0 && (
        <ListSection title="Ready to merge">
          {waiting.readyToMerge.map((card) => {
            const url = prLink(card);
            return (
              <ListRow
                key={card.id}
                leading={<Dot tone="neutral" />}
                title={card.title}
                description={card.repo ?? undefined}
                meta={url ? "Open PR" : undefined}
                onClick={url ? () => window.open(url, "_blank", "noopener,noreferrer") : undefined}
              />
            );
          })}
        </ListSection>
      )}
      {waiting.plansToApprove.length > 0 && (
        <ListSection title="Plans to approve">
          {waiting.plansToApprove.map((card) => (
            <ListRow
              key={card.id}
              leading={<Dot tone="neutral" />}
              title={card.title}
              description={card.next}
              onClick={() => onLeave(() => openCardSheet(card))}
            />
          ))}
        </ListSection>
      )}
      {waiting.readyToStart > 0 && (
        <ListSection title="Ready to start">
          <ListRow
            leading={<Dot tone="neutral" />}
            title={`${waiting.readyToStart} ready to start`}
            description="Cards with approved plans. Start them from the board."
            onClick={() => onLeave(() => goTo({ hub: "work", view: "board" }))}
          />
        </ListSection>
      )}
    </>
  );
}

function DigestList({ lines, note, onFine }: { lines: DigestLine[]; note: FineNote | null; onFine: (line: DigestLine) => void }) {
  const groups = groupLines(lines);
  const sections: [string, DigestLine[]][] = [
    ["Failed", groups.failed],
    ["Asked", groups.asked],
    ["Done on its own", groups.did],
  ];
  return (
    <>
      {note === "failed" && (
        <Notice tone="warn" lead="Couldn't mark that as fine." role="alert">
          Sazed didn't answer. The line is unmarked again.
        </Notice>
      )}
      {note === "conflict" && (
        <Notice tone="warn" lead="That line changed." role="alert">
          It was marked or removed elsewhere. The list is reloaded.
        </Notice>
      )}
      {sections.map(
        ([title, rows]) =>
          rows.length > 0 && (
            <ListSection key={title} title={title}>
              {rows.map((line) => {
                const lineName = lineTitle(line);
                return (
                  <ListRow
                    key={line.id}
                    leading={<Dot tone={lineTone(line)} />}
                    title={lineName}
                    description={lineDescription(line)}
                    meta={`${ago(line.at)} ago`}
                    action={
                      canMarkFine(line) ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className={cn(TAP, "px-3.5")}
                          aria-label={`Fine: ${lineName}`}
                          onClick={() => onFine(line)}
                        >
                          Fine
                        </Button>
                      ) : line.verdict === "fine" ? (
                        <span role="status" className="flex items-center gap-1 text-meta text-muted">
                          <Check aria-hidden="true" className="size-3.5" />
                          Fine
                        </span>
                      ) : undefined
                    }
                  />
                );
              })}
            </ListSection>
          )
      )}
    </>
  );
}
