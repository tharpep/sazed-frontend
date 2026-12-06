import type { CommandSummary, DoneJob, NeedsCard } from "@/api/command";
import type { ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";

const READY_TO_MERGE = "Ready to merge";

export type CardAsk = {
  id: string;
  title: string;
  question: string | null;
  reply: "answer" | "approve";
  card: NeedsCard;
};

export type SessionAsk = {
  id: string;
  title: string;
  question: string;
  reply: "session";
  session: Session;
};

export type Ask = CardAsk | SessionAsk;

export interface Waiting {
  readyToMerge: NeedsCard[];
  plansToApprove: ProjectCard[];
  readyToStart: number;
}

export interface Brief {
  asks: Ask[];
  stuck: NeedsCard[];
  failedWithoutCard: DoneJob[];
  shipped: ProjectCard[];
  waiting: Waiting;
  askCount: number;
  waitingCount: number;
}

type NeedsPlace = CardAsk["reply"] | "merge" | "stuck";

const offers = (card: NeedsCard, id: NeedsCard["actions"][number]["id"]) => card.actions.some((a) => a.id === id);

const questionOf = (card: NeedsCard): string | null => (card.question?.trim() ? card.question : null);

function placeOf(card: NeedsCard): NeedsPlace {
  if (offers(card, "answer") || card.job_status === "needs_input" || questionOf(card) !== null) return "answer";
  if (offers(card, "approve") || card.job_status === "needs_approval") return "approve";
  if (offers(card, "merge") || card.next === READY_TO_MERGE) return "merge";
  return "stuck";
}

function sessionAsk(session: Session & { question: NonNullable<Session["question"]> }): SessionAsk {
  return {
    id: `session:${session.session_id}`,
    title: session.card?.title ?? session.repo ?? session.session_id,
    question: session.question.text,
    reply: "session",
    session,
  };
}

const doneAt = (card: ProjectCard): number => (card.done_at ? Date.parse(card.done_at) : Number.NaN);

export function buildBrief(command: CommandSummary, cards: readonly ProjectCard[], sinceEpochMs: number): Brief {
  const cardAsks: CardAsk[] = [];
  const stuck: NeedsCard[] = [];
  const readyToMerge: NeedsCard[] = [];
  for (const card of command.needs) {
    const place = placeOf(card);
    if (place === "stuck") stuck.push(card);
    else if (place === "merge") readyToMerge.push(card);
    else cardAsks.push({ id: card.id, title: card.title, question: questionOf(card), reply: place, card });
  }
  const onTheBoard = new Set(command.needs.map((c) => c.job_id).filter(Boolean));
  const failedWithoutCard = command.done.latest.filter(
    (job) => job.status !== "succeeded" && Date.parse(job.finished_at) > sinceEpochMs && !onTheBoard.has(job.job_id)
  );
  const sessionAsks = (command.sessions ?? [])
    .filter((s): s is Session & { question: NonNullable<Session["question"]> } => s.question != null)
    .map(sessionAsk);
  const asks: Ask[] = [...cardAsks, ...sessionAsks];
  const shipped = cards
    .filter((c) => c.stage === "done" && doneAt(c) > sinceEpochMs)
    .sort((a, b) => doneAt(b) - doneAt(a));
  const waiting: Waiting = {
    readyToMerge,
    plansToApprove: command.plans_to_approve ?? [],
    readyToStart: command.ready_to_start ?? 0,
  };
  return {
    asks,
    stuck,
    failedWithoutCard,
    shipped,
    waiting,
    askCount: asks.length,
    waitingCount: waiting.readyToMerge.length + waiting.plansToApprove.length + waiting.readyToStart,
  };
}
