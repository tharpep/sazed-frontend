import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, FileText, Pencil, Plus, X } from "lucide-react";

import { Chip, Fold, ListMore, Note, SectionHead } from "@/components/system";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ACTIVE,
  QUIET,
  cardProgress,
  cardsIn,
  cardsOf,
  countsLine,
  progress,
  projectBySlug,
  projectTitle,
  stageCounts,
  type Project,
  type ProjectState,
  type Stage,
  type WorkCard,
} from "./data";
import { PhoneIcon } from "./frame";

export function Ring({ done, total, size = 18 }: { done: number; total: number; size?: number }) {
  const r = 7;
  const c = 2 * Math.PI * r;
  const share = total ? done / total : 0;
  return (
    <svg viewBox="0 0 18 18" width={size} height={size} className="flex-none -rotate-90" aria-label={`${done} of ${total}`}>
      <circle cx="9" cy="9" r={r} fill="none" strokeWidth="2.5" className="stroke-line" />
      <circle
        cx="9"
        cy="9"
        r={r}
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray={`${share * c} ${c}`}
        className={share >= 1 ? "stroke-ok" : "stroke-primary"}
      />
    </svg>
  );
}

const STATE_WORD: Record<ProjectState, { text: string; tone: string }> = {
  running: { text: "running", tone: "text-primary" },
  needs_you: { text: "needs you", tone: "text-warn" },
  next: { text: "ready", tone: "text-ink-2" },
  paused: { text: "paused", tone: "text-muted" },
  quiet: { text: "quiet", tone: "text-muted" },
};

export function StateWord({ state }: { state: ProjectState }) {
  const w = STATE_WORD[state];
  return <span className={cn("text-caption whitespace-nowrap", w.tone)}>{w.text}</span>;
}

export function ProjectTag({ slug }: { slug: string }) {
  return (
    <Badge variant="tag" className="h-4 max-w-36 truncate px-1.5">
      {projectTitle(slug)}
    </Badge>
  );
}

const ORDER: Record<Stage, number> = { needs_me: 0, doing: 1, next: 2, inbox: 3, done: 4 };

export function stepCards(slug: string) {
  const mine = cardsOf(slug);
  return {
    doing: mine.filter((c) => c.stage === "doing"),
    needs: mine.filter((c) => c.stage === "needs_me"),
    next: mine.filter((c) => c.stage === "next").sort((a, b) => Number(b.ready) - Number(a.ready)),
    done: mine.filter((c) => c.stage === "done"),
  };
}

export function inFlightAcross() {
  return [...cardsIn("needs_me"), ...cardsIn("doing")].sort((a, b) => ORDER[a.stage] - ORDER[b.stage]);
}

export function projectLine(p: Project) {
  if (p.current === null) return `Quiet ${p.quietDays} days`;
  const { doing, needs, next } = stepCards(p.slug);
  const step = `Step ${p.current + 1} · ${p.steps[p.current].title}`;
  if (p.state === "paused") return `Paused · ${step}`;
  const tail = needs.length ? `${needs.length} needs you` : doing.length ? `${doing.length} doing` : `${next.filter((c) => c.ready).length} ready`;
  return `${step} · ${tail}`;
}

const ROW =
  "grid h-auto min-h-[52px] w-full grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-none px-4 py-1.5 text-left font-normal whitespace-normal hover:bg-raised/60 aria-[current=true]:bg-raised desk:px-3";

export function ProjectRow({ project, onOpen, current }: { project: Project; onOpen: (slug: string) => void; current?: boolean }) {
  const { done, total } = progress(project);
  return (
    <Button variant="ghost" aria-current={current ? "true" : undefined} className={ROW} onClick={() => onOpen(project.slug)}>
      <Ring done={done} total={total} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body font-medium text-ink">{project.title}</span>
        <span className="truncate text-meta text-ink-2">{projectLine(project)}</span>
      </span>
      <StateWord state={project.state} />
    </Button>
  );
}

export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface", className)}>{children}</div>;
}

export function CountsLine({ onNew }: { onNew?: () => void }) {
  return (
    <div className="flex min-h-11 items-center gap-2 pl-1">
      <p className="min-w-0 flex-1 truncate font-mono text-meta text-muted">{countsLine()}</p>
      {onNew && (
        <PhoneIcon label="New project" onClick={onNew}>
          <Plus aria-hidden="true" />
        </PhoneIcon>
      )}
    </div>
  );
}

export function ProjectLadder({ onOpen, selected, counts = true }: { onOpen: (slug: string) => void; selected?: string | null; counts?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      {counts && <CountsLine onNew={() => undefined} />}
      <Group>
        {ACTIVE.map((p) => (
          <ProjectRow key={p.slug} project={p} onOpen={onOpen} current={selected === p.slug} />
        ))}
      </Group>
      <Fold title={`${QUIET.length} quiet or paused`} className="[&>div:last-child]:p-0">
        <div className="flex flex-col divide-y divide-line">
          {QUIET.map((p) => (
            <ProjectRow key={p.slug} project={p} onOpen={onOpen} current={selected === p.slug} />
          ))}
        </div>
      </Fold>
    </div>
  );
}

const NEXT_TONE: Record<string, string> = { "Ready to merge": "text-warn", "Review asked for changes": "text-warn" };

const CARD_ROW =
  "grid h-auto min-h-12 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-none px-4 py-1 text-left font-normal whitespace-normal hover:bg-raised/60 desk:px-3";

export function CardRow({ card, project = true, rank }: { card: WorkCard; project?: boolean; rank?: number }) {
  return (
    <Button variant="ghost" className={cn(CARD_ROW, rank !== undefined && "grid-cols-[1.5rem_minmax(0,1fr)_auto]", !card.ready && "opacity-70")}>
      {rank !== undefined && <span className="font-mono text-caption text-muted">{rank}</span>}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-body text-ink">{card.title}</span>
        <span className="flex min-w-0 items-center gap-2">
          {project && <ProjectTag slug={card.project} />}
          <span className={cn("truncate text-caption text-muted", NEXT_TONE[card.next])}>{card.next}</span>
        </span>
      </span>
      <span className="font-mono text-caption text-muted">{card.age}</span>
    </Button>
  );
}

export function BoardCard({ card, oneLine }: { card: WorkCard; oneLine?: boolean }) {
  return (
    <Button
      variant="ghost"
      className={cn(
        "flex h-auto w-full flex-col items-stretch gap-1 rounded-lg border border-line bg-surface px-2.5 py-2 text-left font-normal whitespace-normal hover:bg-raised/60",
        !card.ready && "opacity-70"
      )}
    >
      <span className={cn("text-meta text-ink", oneLine ? "truncate" : "line-clamp-2")}>{card.title}</span>
      <span className="flex min-w-0 items-center gap-2">
        <ProjectTag slug={card.project} />
        <span className={cn("min-w-0 flex-1 truncate text-caption text-muted", NEXT_TONE[card.next])}>{card.next}</span>
        <span className="font-mono text-caption text-muted">{card.age}</span>
      </span>
    </Button>
  );
}

export function GroupHead({ title, count, children }: { title: string; count?: number; children?: ReactNode }) {
  return (
    <div className="flex items-baseline gap-2 px-1 pt-1">
      <SectionHead title={title} count={count} className="px-0" />
      {children}
    </div>
  );
}

export function NoneLine({ children }: { children: ReactNode }) {
  return <p className="px-4 py-2.5 text-meta text-muted desk:px-3">{children}</p>;
}

export function ProjectPhoneHeader({ slug, onBack }: { slug: string; onBack: () => void }) {
  return (
    <>
      <PhoneIcon label="Back to projects" onClick={onBack}>
        <ChevronLeft aria-hidden="true" />
      </PhoneIcon>
      <h1 className="min-w-0 flex-1 truncate text-title font-semibold text-ink">{projectTitle(slug)}</h1>
      <PhoneIcon label="Edit project">
        <Pencil aria-hidden="true" />
      </PhoneIcon>
    </>
  );
}

function StepFolds({ project }: { project: Project }) {
  if (project.current === null) return null;
  const at = project.current;
  const later = project.steps.slice(at + 1);
  return (
    <>
      {at > 0 && (
        <Fold title={at === 1 ? "Step 1 done" : `Steps 1 to ${at} done`}>
          <ol className="flex flex-col gap-1.5 py-1">
            {project.steps.slice(0, at).map((s, i) => (
              <li key={s.title} className="flex gap-2 text-meta text-ink-2">
                <span className="w-4 font-mono text-muted">{i + 1}</span>
                {s.title}
              </li>
            ))}
          </ol>
        </Fold>
      )}
      {later.length > 0 && (
        <Fold title={`Later: ${later.map((s) => s.title).join(", ")}`} className="[&_button>span:first-child]:line-clamp-1">
          <ol className="flex flex-col gap-1.5 py-1">
            {later.map((s, i) => (
              <li key={s.title} className="flex gap-2 text-meta text-ink-2">
                <span className="w-4 font-mono text-muted">{at + i + 2}</span>
                {s.title}
              </li>
            ))}
          </ol>
        </Fold>
      )}
    </>
  );
}

function NextGroup({ cards, limit }: { cards: WorkCard[]; limit: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? cards : cards.slice(0, limit);
  return (
    <Group>
      {shown.map((c) => (
        <CardRow key={c.id} card={c} project={false} />
      ))}
      {!all && cards.length > limit && <ListMore count={cards.length - limit} onClick={() => setAll(true)} />}
    </Group>
  );
}

export function SummaryLine({ project }: { project: Project }) {
  const { done, total } = cardProgress(project.slug);
  return (
    <p className="flex items-center gap-2 text-meta text-ink-2">
      <Ring done={progress(project).done} total={project.steps.length} size={16} />
      {project.current !== null ? `Step ${project.current + 1} of ${project.steps.length}` : `${progress(project).done} of ${project.steps.length} steps`}
      <span className="text-muted">·</span>
      <span className="font-mono text-caption">
        {done} of {total} done
      </span>
      <span className="ml-auto">
        <StateWord state={project.state} />
      </span>
    </p>
  );
}

function CurrentStep({ project, nextLimit, columns }: { project: Project; nextLimit: number; columns?: boolean }) {
  const { doing, needs, next } = stepCards(project.slug);
  const flight = (
    <div className="flex flex-col gap-2">
      <GroupHead title="In flight" count={doing.length} />
      <Group>{doing.length ? doing.map((c) => <CardRow key={c.id} card={c} project={false} />) : <NoneLine>Nothing building on this step.</NoneLine>}</Group>
      <GroupHead title="Needs you" count={needs.length} />
      <Group>{needs.length ? needs.map((c) => <CardRow key={c.id} card={c} project={false} />) : <NoneLine>Nothing waits on you here.</NoneLine>}</Group>
    </div>
  );
  const nextBlock = (
    <div className="flex flex-col gap-2">
      <GroupHead title="Next" count={next.length} />
      {next.length ? <NextGroup cards={next} limit={nextLimit} /> : <Group><NoneLine>Nothing ranked for this step.</NoneLine></Group>}
    </div>
  );
  return (
    <section className="flex flex-col gap-2">
      {project.current !== null && (
        <h2 className="px-1 text-body font-medium text-ink">
          <span className="font-mono text-muted">Step {project.current + 1}</span> · {project.steps[project.current].title}
        </h2>
      )}
      {columns ? (
        <div className="grid grid-cols-2 gap-5">
          {flight}
          {nextBlock}
        </div>
      ) : (
        <>
          {flight}
          {nextBlock}
        </>
      )}
    </section>
  );
}

export function ProjectPhoneBody({ slug }: { slug: string }) {
  const project = projectBySlug(slug);
  return (
    <div className="flex flex-col gap-3 px-4 pt-3">
      <SummaryLine project={project} />
      <CurrentStep project={project} nextLimit={3} />
      <StepFolds project={project} />
      <Note lead="Latest." className="line-clamp-2">
        {project.update}
      </Note>
    </div>
  );
}

export function StepChips({ project }: { project: Project }) {
  return (
    <ol aria-label="Steps" className="flex flex-wrap items-center gap-1">
      {project.steps.map((s, i) => {
        const now = i === project.current;
        return (
          <li
            key={s.title}
            title={s.title}
            className={cn(
              "flex h-7 min-w-7 items-center justify-center gap-1.5 rounded-md border px-2 font-mono text-caption",
              s.status === "done" && "border-transparent bg-raised text-muted",
              now && "border-primary text-primary",
              !now && s.status !== "done" && "border-line text-ink-2"
            )}
          >
            {i + 1}
            {now && <span className="font-sans text-meta">{s.title}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function ProjectCentre({ slug, onBack }: { slug: string; onBack?: () => void }) {
  const project = projectBySlug(slug);
  return (
    <div className="flex max-w-[820px] flex-col gap-4 px-8 py-5">
      {onBack && (
        <Button variant="ghost" size="sm" className="-ml-2 w-fit gap-1 font-normal text-ink-2" onClick={onBack}>
          <ChevronLeft aria-hidden="true" />
          Projects
        </Button>
      )}
      <div className="flex items-center gap-3">
        <h2 className="min-w-0 flex-1 truncate text-title font-semibold text-ink">{project.title}</h2>
        <Button variant="ghost" size="icon-sm" aria-label="Edit project">
          <Pencil aria-hidden="true" />
        </Button>
      </div>
      <SummaryLine project={project} />
      <StepChips project={project} />
      <CurrentStep project={project} nextLimit={8} columns />
      <div className="flex flex-col gap-2">
        <StepFolds project={project} />
      </div>
    </div>
  );
}

export function ProjectSide({ slug }: { slug: string }) {
  const project = projectBySlug(slug);
  const shipped = stepCards(slug).done;
  return (
    <div className="flex flex-col gap-4 px-3 py-4">
      <section className="flex flex-col gap-1.5">
        <h3 className="px-1 text-meta text-muted">Latest update</h3>
        <p className="px-1 text-meta text-ink-2">{project.update}</p>
      </section>
      <section className="flex flex-col gap-1.5">
        <h3 className="px-1 text-meta text-muted">Shipped in the last 14 days · {shipped.length}</h3>
        <Group>
          {shipped.length ? (
            shipped.map((c) => (
              <div key={c.id} className="flex gap-2 px-3 py-2">
                <span className="line-clamp-2 min-w-0 flex-1 text-meta text-ink">{c.title}</span>
                <span className="font-mono text-caption text-muted">{c.age}</span>
              </div>
            ))
          ) : (
            <NoneLine>Nothing shipped in 14 days.</NoneLine>
          )}
        </Group>
      </section>
      {project.plans.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h3 className="px-1 text-meta text-muted">Plans</h3>
          <div className="flex flex-col">
            {project.plans.map((p) => (
              <Button key={p} variant="ghost" size="sm" className="justify-start gap-2 font-normal text-primary hover:text-primary">
                <FileText aria-hidden="true" />
                {p}
              </Button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function ThreePanes({ left, centre, right }: { left: ReactNode; centre: ReactNode; right: ReactNode }) {
  return (
    <>
      <nav aria-label="Projects" className="w-[340px] flex-none overflow-y-auto border-r border-line p-3">
        {left}
      </nav>
      <section aria-label="Selected" className="min-w-0 flex-1 overflow-y-auto">
        {centre}
      </section>
      <aside className="w-[300px] flex-none overflow-y-auto border-l border-line">{right}</aside>
    </>
  );
}

const STAGES: { id: Stage; name: string }[] = [
  { id: "inbox", name: "Inbox" },
  { id: "next", name: "Next" },
  { id: "doing", name: "Doing" },
  { id: "needs_me", name: "Needs me" },
  { id: "done", name: "Done" },
];

const STAGE_TAB =
  "grid h-auto min-h-[50px] min-w-0 content-center justify-items-center gap-0 rounded-lg px-0 py-0.5 font-normal text-ink-2 hover:bg-raised/60 aria-selected:bg-raised aria-selected:text-ink";

export function PhoneBoard() {
  const counts = stageCounts();
  const [stage, setStage] = useState<Stage>("needs_me");
  const cards = cardsIn(stage).sort((a, b) => Number(b.ready) - Number(a.ready));
  const [all, setAll] = useState(false);
  const shown = all ? cards : cards.slice(0, 12);
  return (
    <div className="flex flex-col gap-3 px-4 pt-3">
      <div role="tablist" aria-label="Stages" className="grid grid-cols-5 gap-0.5 rounded-[10px] border border-line bg-surface p-0.5">
        {STAGES.map((s) => (
          <Button
            key={s.id}
            variant="ghost"
            role="tab"
            aria-selected={s.id === stage}
            className={STAGE_TAB}
            onClick={() => {
              setStage(s.id);
              setAll(false);
            }}
          >
            <b className={cn("font-mono text-title font-medium", s.id === "needs_me" ? "text-warn" : "text-ink")}>{counts[s.id]}</b>
            <span className="text-caption">{s.name}</span>
          </Button>
        ))}
      </div>
      <Group>
        {shown.map((c) => (
          <CardRow key={c.id} card={c} />
        ))}
        {!all && cards.length > shown.length && <ListMore count={cards.length - shown.length} onClick={() => setAll(true)} />}
      </Group>
    </div>
  );
}

export function DesktopBoard() {
  const counts = stageCounts();
  return (
    <div className="flex min-h-0 flex-1 gap-3 px-6 py-4">
      {STAGES.map((s) => {
        const cards = cardsIn(s.id).sort((a, b) => Number(b.ready) - Number(a.ready));
        return (
          <section
            key={s.id}
            aria-label={s.name}
            className="flex min-h-0 min-w-0 flex-col gap-2"
            style={{ flex: s.id === "next" ? 1.35 : s.id === "done" ? 0.8 : 1 }}
          >
            <div className="flex items-baseline gap-2 px-1">
              <h2 className="text-body font-medium text-ink">{s.name}</h2>
              <span className={cn("font-mono text-meta", s.id === "needs_me" ? "text-warn" : "text-muted")}>{counts[s.id]}</span>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
              {cards.map((c) => (
                <BoardCard key={c.id} card={c} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function SummaryRow({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <Button variant="ghost" onClick={onClick} className="h-auto min-h-11 w-full justify-between rounded-none px-4 text-meta font-normal text-ink-2 desk:px-3">
      {children}
      <ChevronRight className="text-muted" aria-hidden="true" />
    </Button>
  );
}

export function ProjectChips({ onOpen, onQuiet }: { onOpen: (slug: string) => void; onQuiet?: () => void }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] desk:mx-0 desk:flex-wrap desk:px-0">
      {ACTIVE.map((p) => (
        <Chip key={p.slug} tone={p.state === "needs_you" ? "warn" : "neutral"} onClick={() => onOpen(p.slug)} className="gap-1.5">
          <Ring done={progress(p).done} total={p.steps.length} size={14} />
          {p.title}
        </Chip>
      ))}
      {onQuiet && (
        <Chip onClick={onQuiet} className="text-muted">
          {QUIET.length} quiet
        </Chip>
      )}
    </div>
  );
}

export function NowList({ nextLimit = 5, onInbox }: { nextLimit?: number; onInbox?: () => void }) {
  const needs = cardsIn("needs_me");
  const doing = cardsIn("doing");
  const ready = cardsIn("next").filter((c) => c.ready);
  const doneToday = cardsIn("done").filter((c) => c.doneToday).length;
  const [all, setAll] = useState(false);
  const shown = all ? ready : ready.slice(0, nextLimit);
  return (
    <div className="flex flex-col gap-2">
      <GroupHead title="Needs me" count={needs.length} />
      <Group>{needs.length ? needs.map((c) => <CardRow key={c.id} card={c} />) : <NoneLine>Nothing needs you.</NoneLine>}</Group>
      <GroupHead title="Doing" count={doing.length} />
      <Group>
        {doing.map((c) => (
          <CardRow key={c.id} card={c} />
        ))}
      </Group>
      <GroupHead title="Next" count={ready.length}>
        <span className="text-caption text-muted">ready to start</span>
      </GroupHead>
      <Group>
        {shown.map((c, i) => (
          <CardRow key={c.id} card={c} rank={i + 1} />
        ))}
        {!all && ready.length > nextLimit && <ListMore count={ready.length - nextLimit} onClick={() => setAll(true)} />}
      </Group>
      <Group className="mt-1">
        <SummaryRow onClick={onInbox}>
          <span>
            <b className="font-mono font-medium text-ink">{cardsIn("inbox").length}</b> in inbox · triage
          </span>
        </SummaryRow>
        <SummaryRow>
          <span>
            <b className="font-mono font-medium text-ink">{doneToday}</b> done today
          </span>
        </SummaryRow>
      </Group>
    </div>
  );
}

function Edge({ stage, open, onToggle }: { stage: Stage; open: boolean; onToggle: () => void }) {
  const name = stage === "inbox" ? "Inbox" : "Done";
  const cards = cardsIn(stage);
  if (!open) {
    return (
      <Button
        variant="ghost"
        aria-label={`${name}, ${cards.length}. Open`}
        onClick={onToggle}
        className={cn("h-full w-11 flex-none flex-col justify-start gap-2 rounded-none px-0 pt-4 font-normal", stage === "inbox" ? "border-r border-line" : "border-l border-line")}
      >
        <b className="font-mono text-meta font-medium text-ink">{cards.length}</b>
        <span className="text-meta text-ink-2 [writing-mode:vertical-rl]">{stage === "done" ? "Done, 14 days" : name}</span>
      </Button>
    );
  }
  return (
    <section aria-label={name} className={cn("flex w-[300px] flex-none flex-col gap-2 py-4", stage === "inbox" ? "border-r border-line pl-4" : "border-l border-line pr-4")}>
      <div className="flex items-center gap-2 px-1">
        <h2 className="text-body font-medium text-ink">{name}</h2>
        <span className="font-mono text-meta text-muted">{cards.length}</span>
        <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label={`Close ${name}`} onClick={onToggle}>
          <X aria-hidden="true" />
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
        {cards.map((c) => (
          <BoardCard key={c.id} card={c} />
        ))}
      </div>
    </section>
  );
}

export function StageBandAndNext({ header }: { header?: ReactNode }) {
  const needs = cardsIn("needs_me");
  const doing = cardsIn("doing");
  const ready = cardsIn("next").filter((c) => c.ready);
  const notReady = cardsIn("next").length - ready.length;
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex flex-none flex-col gap-3 border-b border-line px-6 py-4">
        {header}
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,3fr)] gap-5">
          <div className="flex flex-col gap-2">
            <GroupHead title="Needs me" count={needs.length} />
            <div className="flex flex-col gap-1.5">
              {needs.map((c) => (
                <BoardCard key={c.id} card={c} oneLine />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <GroupHead title="Doing" count={doing.length} />
            <div className="grid grid-cols-3 gap-1.5">
              {doing.map((c) => (
                <BoardCard key={c.id} card={c} oneLine />
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-6 pt-3">
        <GroupHead title="Next" count={ready.length}>
          <span className="text-caption text-muted">ranked, ready to start · {notReady} more wait on an earlier step</span>
        </GroupHead>
        <div className="min-h-0 flex-1 overflow-y-auto pb-4">
          <Group>
            {ready.map((c, i) => (
              <CardRow key={c.id} card={c} rank={i + 1} />
            ))}
          </Group>
        </div>
      </div>
    </div>
  );
}

export function DesktopStages({ header }: { header?: ReactNode }) {
  const [inbox, setInbox] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <>
      <Edge stage="inbox" open={inbox} onToggle={() => setInbox(!inbox)} />
      <StageBandAndNext header={header} />
      <Edge stage="done" open={done} onToggle={() => setDone(!done)} />
    </>
  );
}
