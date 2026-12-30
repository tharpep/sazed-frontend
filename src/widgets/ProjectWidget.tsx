import { useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";

import type { Project, ProjectCard, Workstream, WorkstreamStatus } from "@/api/projects";
import { Button } from "@/components/ui/button";
import { dayWithYear } from "@/features/projects/map/words";
import { cn } from "@/lib/utils";

import { CardAnswer, CardFrame, CardHeader, Num } from "./card/frame";
import { StackedMeter, StepSquare as MarkSquare, type StepMark, type Tone } from "./card/marks";
import { STATUS_LABEL, STATUS_TEXT } from "./projectParts";
import {
  cardFacts,
  countLine,
  foldSteps,
  GROUP_NAME,
  groupStepCards,
  liveSteps,
  stepNumbers,
  trackText,
  type GroupedCards,
} from "./projectWork";
import { CardSquares, StepSquare } from "./stepTrack";

const GROUP_SHOWN = 8;
// Past this many steps the squares shrink and lose their numbers, so a long ladder stays under
// the host's height cap.
const BIG_LADDER = 24;

type OpenableCard = Pick<ProjectCard, "id" | "job_id"> & { kind: string };

export interface AffectedCard {
  id: string;
  title: string;
  stage: string;
  home: string;
}

const STAGE_WORD: Record<string, string> = {
  inbox: "Inbox",
  next: "Next",
  doing: "In flight",
  needs_me: "Needs you",
  done: "Done",
};

interface ProjectWidgetProps extends Project {
  affectedBy?: readonly AffectedCard[];
  /** Absent in MCP Apps hosts, where there is no list to go back to. */
  onBack?: () => void;
  /** Console only: with it the step ladder and card lists draw under the card. */
  onOpenCard?: (card: OpenableCard) => void;
}

const MARK: Record<WorkstreamStatus, StepMark> = {
  done: "done",
  in_flight: "flight",
  needs_me: "asking",
  blocked: "blocked",
  next: "other",
  planned: "planned",
  dropped: "dropped",
};

const STATE: Partial<Record<WorkstreamStatus, { word: string; className: string }>> = {
  in_flight: { word: "running", className: "text-card-info" },
  needs_me: { word: "needs you", className: "text-card-warn" },
  blocked: { word: "blocked", className: "text-card-err" },
};

// H fills a next step grey, and a shrunk blocked square shows its hatch on a solid err fill; the
// wrapper's background shows through the square's own transparent fill or stripes.
function squareBackdrop(status: WorkstreamStatus, small: boolean): string | false {
  if (status === "next") return "bg-card-ink-3/30";
  if (status === "blocked" && small) return "bg-card-err-fill";
  return false;
}

const LEGEND: { statuses: WorkstreamStatus[]; word: string; dot: string }[] = [
  { statuses: ["done"], word: "done", dot: "bg-card-ok-fill" },
  { statuses: ["in_flight"], word: "in flight", dot: "bg-card-info-fill" },
  { statuses: ["needs_me"], word: "waiting on you", dot: "bg-card-warn-fill" },
  { statuses: ["blocked"], word: "blocked", dot: "bg-card-err-fill" },
  { statuses: ["next"], word: "next", dot: "bg-card-ink-3/55" },
  { statuses: ["planned"], word: "planned", dot: "border-[1.5px] border-card-ink-3" },
];

/** "5 done · 2 running · 1 waiting · 8 next" for a step's cards. */
export function cardCounts(step: Workstream): string {
  const { done, in_flight, needs_me, next, total } = step.progress;
  if (!total) return "No cards";
  return [`${done} done`, in_flight && `${in_flight} running`, needs_me && `${needs_me} waiting`, next && `${next} next`].filter(Boolean).join(" · ");
}

/** The H card: state, the step squares with a legend, the current step's cards, the latest update. */
function ProjectCardView(project: Project) {
  const live = liveSteps(project.workstreams);
  const numbers = stepNumbers(project.workstreams);
  const currentId = project.current?.id ?? null;
  const current = live.find((w) => w.id === currentId);
  const n = current ? numbers.get(current.id) : undefined;
  const state = project.state !== "active" ? { word: project.state, className: "text-card-ink-3" } : current && STATE[current.status];
  const tail = current
    ? `step ${n} of ${live.length} ${STATUS_LABEL[current.status]}`
    : live.length
      ? `${project.steps_done} of ${live.length} steps done`
      : "no steps yet";
  const small = live.length > BIG_LADDER;
  const parts: { share: number; tone: Tone }[] = current?.progress.total
    ? [
        { share: current.progress.done / current.progress.total, tone: "ok" },
        { share: current.progress.in_flight / current.progress.total, tone: "info" },
        { share: current.progress.needs_me / current.progress.total, tone: "warn" },
      ].filter((p): p is { share: number; tone: Tone } => p.share > 0)
    : [];
  const update = project.latest_update ?? (live.length ? project.headline : null);

  return (
    <CardFrame>
      <CardHeader
        right={
          state && (
            <span data-state>
              <Num className={state.className}>{state.word}</Num>
            </span>
          )
        }
      >
        Project
      </CardHeader>
      <CardAnswer>
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-1">
          <span className="max-w-full min-w-0 truncate" title={project.title}>
            {project.title}
          </span>
          <span data-tail className="font-normal text-card-ink-3">
            · {tail}
          </span>
        </span>
      </CardAnswer>
      {live.length > 0 && (
        <>
          <div role="img" aria-label={trackText(project.workstreams, currentId)} className={cn("flex flex-wrap", small ? "gap-[3px]" : "gap-1")}>
            {live.map((w) => (
              <span
                key={w.id}
                data-step={w.status}
                className={cn(
                  "inline-flex",
                  small ? "rounded-[3px]" : "rounded-md",
                  squareBackdrop(w.status, small),
                  w.id === currentId && "outline-[1.5px] outline-offset-1 outline-card-ink"
                )}
              >
                <MarkSquare
                  mark={MARK[w.status]}
                  label={String(numbers.get(w.id))}
                  title={`Step ${numbers.get(w.id)}: ${w.title} · ${STATUS_LABEL[w.status]}`}
                  small={small}
                />
              </span>
            ))}
          </div>
          <div aria-hidden="true" className="mt-1 mb-2 flex flex-wrap gap-x-2.5 gap-y-0.5 text-caption text-card-ink-3">
            {LEGEND.filter((l) => l.statuses.some((s) => live.some((w) => w.status === s))).map((l) => (
              <span key={l.word} className="inline-flex items-center gap-1">
                <i className={cn("inline-block size-2 rounded-full", l.dot)} />
                {l.word}
              </span>
            ))}
          </div>
        </>
      )}
      {current && (
        <>
          <div className="truncate text-body" title={current.title}>
            {n} · {current.title}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 py-1">
            <StackedMeter parts={parts} />
            <Num>{cardCounts(current)}</Num>
          </div>
        </>
      )}
      {update && (
        <p className="mt-1.5 mb-0 line-clamp-2 text-caption [overflow-wrap:anywhere] text-card-ink-3">
          {project.latest_update && project.latest_update_at && (
            <span className="whitespace-nowrap">{dayWithYear(project.latest_update_at)} · </span>
          )}
          {update}
        </p>
      )}
    </CardFrame>
  );
}

const ROW = "grid w-full grid-cols-[24px_minmax(0,1fr)_auto] items-start gap-x-2.5 px-3 py-2.5 text-left md:px-4";

function CardRow({ card, onOpen }: { card: ProjectCard; onOpen: (card: ProjectCard) => void }) {
  const facts = cardFacts(card);
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(card)}
        className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] flex-col justify-center gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-raised sm:min-h-0"
      >
        <span className={cn("line-clamp-2 text-body", card.stage === "done" ? "text-ink-2" : "text-ink")}>{card.title}</span>
        {facts.text && <span className={cn("block truncate text-caption", facts.warn ? "text-warn" : "text-muted-foreground")}>{facts.text}</span>}
      </button>
    </li>
  );
}

function Group({ group, onOpen }: { group: GroupedCards; onOpen: (card: ProjectCard) => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? group.cards : group.cards.slice(0, GROUP_SHOWN);
  return (
    <section aria-label={GROUP_NAME[group.group]} className="flex flex-col">
      <h4 className="flex items-baseline gap-2 py-1 text-meta font-medium text-ink-2">
        {GROUP_NAME[group.group]}
        <span className="font-mono font-normal text-muted-foreground tabular-nums">{group.cards.length}</span>
      </h4>
      <ul className="flex flex-col">
        {shown.map((c) => (
          <CardRow key={c.id} card={c} onOpen={onOpen} />
        ))}
      </ul>
      {group.cards.length > GROUP_SHOWN && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="inline-flex min-h-11 items-center self-start text-meta text-primary hover:underline sm:min-h-8"
        >
          {all ? "Show fewer" : `Show all ${group.cards.length}`}
        </button>
      )}
    </section>
  );
}

function StepRow({
  step,
  number,
  open,
  current,
  onToggle,
  onOpen,
}: {
  step: Workstream;
  number: number | undefined;
  open: boolean;
  current: boolean;
  onToggle: () => void;
  onOpen: (card: ProjectCard) => void;
}) {
  const cards = step.cards ?? [];
  const groups = groupStepCards(cards);
  return (
    <li className="flex flex-col">
      <button type="button" aria-expanded={open} onClick={onToggle} className={cn(ROW, "min-h-12 hover:bg-raised")}>
        <StepSquare step={step} number={number} current={current} className="size-6" />
        <span className="min-w-0">
          <span className={cn("block text-body", current || open ? "font-medium text-ink" : "text-ink-2")}>
            <span className="sr-only">{number ? `Step ${number}: ` : "Dropped step: "}</span>
            {step.title}
          </span>
          <span className="block text-caption text-muted-foreground">
            {step.progress.total ? `${step.progress.done} of ${step.progress.total} done` : "No cards"}
          </span>
        </span>
        <span className={cn("text-caption whitespace-nowrap", STATUS_TEXT[step.status])}>{STATUS_LABEL[step.status]}</span>
      </button>
      {open && (
        <div className="flex flex-col gap-3 pr-3 pb-3 pl-[46px] md:pr-4 md:pl-[50px]">
          {step.summary && <p className="text-meta text-ink-2">{step.summary}</p>}
          {cards.length === 0 ? (
            <p className="text-meta text-muted-foreground">No cards under this step.</p>
          ) : (
            <>
              <p className="text-meta text-ink-2">{countLine(groups)}</p>
              <CardSquares cards={cards} />
              {groups.map((g) => (
                <Group key={g.group} group={g} onOpen={onOpen} />
              ))}
            </>
          )}
        </div>
      )}
    </li>
  );
}

function CardList({
  title,
  items,
  onOpen,
}: {
  title: string;
  items: { card: ProjectCard; step: string }[];
  onOpen: (card: ProjectCard) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5 p-3 md:p-4">
      <h3 className="text-meta text-muted-foreground">
        {title} <span className="font-mono text-caption">{items.length}</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-meta text-muted-foreground">Nothing.</p>
      ) : (
        <ul className="flex flex-col">
          {items.map(({ card, step }) => (
            <li key={card.id}>
              <button
                type="button"
                onClick={() => onOpen(card)}
                className="-mx-2 flex min-h-11 w-[calc(100%+1rem)] flex-col justify-center rounded-md px-2 py-1 text-left hover:bg-raised sm:min-h-0"
              >
                <span className="text-meta text-ink">{card.title}</span>
                <span className="text-caption text-muted-foreground">{step}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AffectedBy({ cards, onOpen }: { cards: readonly AffectedCard[]; onOpen: (card: AffectedCard) => void }) {
  return (
    <section aria-label="Also affected by" className="flex flex-col gap-1.5 rounded-lg border border-line bg-surface p-3 md:p-4">
      <h3 className="text-meta text-muted-foreground">
        Also affected by <span className="font-mono text-caption">{cards.length}</span>
      </h3>
      <ul className="flex flex-col">
        {cards.map((card) => (
          <li key={card.id}>
            <Button
              variant="ghost"
              onClick={() => onOpen(card)}
              className="-mx-2 h-auto min-h-11 w-[calc(100%+1rem)] flex-col items-start justify-center gap-0 px-2 py-1 text-left font-normal whitespace-normal sm:min-h-0"
            >
              <span className="text-meta text-ink">{card.title}</span>
              <span className="text-caption text-muted-foreground">
                {STAGE_WORD[card.stage] ?? card.stage} · home: {card.home}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The console's ladder under the card: every step with its cards, then In flight, Needs you and Next. */
function ProjectLadder({
  project,
  affectedBy,
  onOpenCard,
}: {
  project: Project;
  affectedBy: readonly AffectedCard[];
  onOpenCard: (card: OpenableCard) => void;
}) {
  const { workstreams } = project;
  const currentId = project.current?.id ?? null;
  // Held here rather than per row, so a poll that reorders steps keeps what Pryce opened.
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(currentId ? [currentId] : []));
  const [foldOpen, setFoldOpen] = useState(false);
  const all = workstreams.flatMap((w) => (w.cards ?? []).map((card) => ({ card, step: w.title })));
  const byStage = (stage: ProjectCard["stage"]) => all.filter((x) => x.card.stage === stage);

  function toggle(id: string) {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  }

  const numbers = stepNumbers(workstreams);
  const stepRow = (step: Workstream): ReactNode => (
    <StepRow
      key={step.id}
      step={step}
      number={numbers.get(step.id)}
      open={open.has(step.id)}
      current={step.id === currentId}
      onToggle={() => toggle(step.id)}
      onOpen={onOpenCard}
    />
  );

  return (
    <>
      <ol className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
        {foldSteps(workstreams).map((entry) =>
          entry.kind === "step" ? (
            stepRow(entry.step)
          ) : (
            <li key="fold" className="flex flex-col divide-y divide-line">
              <button
                type="button"
                aria-expanded={foldOpen}
                onClick={() => setFoldOpen(!foldOpen)}
                className={cn(ROW, "min-h-12 hover:bg-raised")}
              >
                <span aria-hidden="true" className="grid size-6 place-items-center text-caption text-ok">
                  {"✓"}
                </span>
                <span className="min-w-0">
                  <span className="block text-body text-ink-2">1 to {entry.steps.length} done</span>
                  <span className="line-clamp-2 text-caption text-muted-foreground">{entry.steps.map((s) => s.step.title).join(", ")}</span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  className={cn("mt-0.5 size-4 text-muted-foreground transition-transform motion-reduce:transition-none", foldOpen && "rotate-90")}
                />
              </button>
              {foldOpen && <ol className="flex flex-col divide-y divide-line bg-bg/40">{entry.steps.map((s) => stepRow(s.step))}</ol>}
            </li>
          )
        )}
      </ol>

      <div className="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
        <CardList title="In flight" items={byStage("doing")} onOpen={onOpenCard} />
        <CardList title="Needs you" items={byStage("needs_me")} onOpen={onOpenCard} />
        <CardList title="Next" items={byStage("next")} onOpen={onOpenCard} />
      </div>

      {affectedBy.length > 0 && <AffectedBy cards={affectedBy} onOpen={(card) => onOpenCard({ id: card.id, kind: "item", job_id: null })} />}
    </>
  );
}

export function ProjectWidget({ onBack, onOpenCard, affectedBy = [], ...project }: ProjectWidgetProps) {
  if (!onBack && !onOpenCard) return <ProjectCardView {...project} />;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="-ml-1 inline-flex min-h-11 items-center gap-1 self-start rounded-md px-1 py-0.5 text-meta sm:min-h-0 text-ink-2 transition-colors hover:bg-raised hover:text-ink"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Projects
          </button>
        )}
        <ProjectCardView {...project} />
      </div>
      {onOpenCard && <ProjectLadder project={project} affectedBy={affectedBy} onOpenCard={onOpenCard} />}
    </div>
  );
}
