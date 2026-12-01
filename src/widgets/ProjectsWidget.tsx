import type { Project, Workstream, WorkstreamStatus } from "@/api/projects";
import { cn } from "@/lib/utils";

import { CardAnswer, CardFrame, CardHeader, MoreLine, Num } from "./card/frame";
import { liveSteps, stepNumbers, trackText } from "./projectWork";

// The MCP card's cut (redesign-checks.md, Choices); the console Projects page passes no limit.
export const CARD_ROWS = 5;
const NAMED_PAUSED = 2;

interface ProjectsWidgetProps {
  projects: Project[];
  /** Absent in MCP Apps hosts, where the title is plain text. */
  onOpen?: (slug: string) => void;
  /** Rows shown before "+N more"; absent lists every project. */
  limit?: number;
}

const CELL: Record<WorkstreamStatus, string> = {
  done: "bg-card-ok-fill",
  in_flight: "bg-card-info-fill",
  needs_me: "bg-card-warn-fill",
  next: "bg-card-ink-3/55",
  planned: "bg-card-track",
  blocked: "bg-[repeating-linear-gradient(135deg,var(--color-card-err-fill)_0_2px,transparent_2px_5px)]",
  dropped: "hidden",
};

/** One equal cell per live step, the current one outlined. */
export function SegmentTrack({ steps, currentId }: { steps: Workstream[]; currentId: string | null }) {
  return (
    <span role="img" aria-label={trackText(steps, currentId)} className="grid h-1.5 auto-cols-fr grid-flow-col gap-[3px]">
      {liveSteps(steps).map((w) => (
        <i
          key={w.id}
          className={cn(
            "block min-w-0 rounded-[2px]",
            CELL[w.status],
            w.id === currentId && "outline-[1.5px] outline-offset-1 outline-card-ink"
          )}
        />
      ))}
    </span>
  );
}

const has = (p: Project, status: WorkstreamStatus) => p.workstreams.some((w) => w.status === status);

function stateWord(p: Project) {
  if (p.state !== "active") return <Num className="text-card-ink-3">{p.state}</Num>;
  if (has(p, "needs_me")) return <Num className="text-card-warn">needs you</Num>;
  if (has(p, "in_flight")) return <Num className="text-card-info">running</Num>;
  return (
    <Num className="text-card-ink-3">
      {p.steps_done}/{p.steps_total}
    </Num>
  );
}

// Under 300px of card the tail drops "on you", so the answer stays on one line and the card
// keeps its margin under the host's height cap.
const ON_YOU = <span className="@max-[300px]:hidden"> on you</span>;

function stepLine(p: Project): string {
  const n = p.current ? stepNumbers(p.workstreams).get(p.current.id) : undefined;
  if (p.current && n) return `Step ${n}: ${p.current.title}`;
  if (p.steps_total && p.steps_done === p.steps_total) return `All ${p.steps_total} steps done`;
  return p.latest_update ?? p.headline;
}

/** "19 projects · 3 in flight · none waiting on you". */
export function projectsAnswer(projects: readonly Project[]) {
  const flight = projects.filter((p) => has(p, "in_flight")).length;
  const waiting = projects.filter((p) => has(p, "needs_me") || p.progress.needs_me > 0).length;
  return {
    head: `${projects.length} ${projects.length === 1 ? "project" : "projects"}`,
    tail: (
      <>
        {flight} in flight · {waiting || "none"} waiting{ON_YOU}
      </>
    ),
  };
}

/** "14 more, by rank · Obscura paused", naming up to two paused projects among the hidden ones. */
export function moreLine(hidden: readonly Project[]): string {
  const paused = hidden.filter((p) => p.state === "paused");
  const pausedText = paused.length
    ? paused.length <= NAMED_PAUSED
      ? `${paused.map((p) => p.title).join(" and ")} paused`
      : `${paused.length} paused`
    : null;
  return [`+${hidden.length} more, by rank`, pausedText].filter(Boolean).join(" · ");
}

function ProjectRow({ project: p, onOpen }: { project: Project; onOpen?: (slug: string) => void }) {
  return (
    <div data-project-row className={cn("relative border-t border-card-line py-[5px]", onOpen && "hover:bg-card-track/50")}>
      <div className="mb-[3px] flex min-w-0 items-baseline gap-2 text-body">
        {onOpen ? (
          <button
            type="button"
            onClick={() => onOpen(p.slug)}
            className="min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left text-card-ink after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card-info-fill"
          >
            {p.title}
          </button>
        ) : (
          <span className="min-w-0 flex-1 truncate">{p.title}</span>
        )}
        <span data-state>{stateWord(p)}</span>
      </div>
      {p.workstreams.length > 0 && <SegmentTrack steps={p.workstreams} currentId={p.current?.id ?? null} />}
      <div className="mt-[3px] truncate text-caption text-card-ink-3">{stepLine(p)}</div>
    </div>
  );
}

/** Every project as a row: its state, a segmented step track and the current step. */
export function ProjectsWidget({ projects, onOpen, limit }: ProjectsWidgetProps) {
  if (projects.length === 0) {
    return (
      <CardFrame>
        <CardHeader>Projects</CardHeader>
        <CardAnswer className="mb-0">No projects yet</CardAnswer>
      </CardFrame>
    );
  }
  const shown = limit ? projects.slice(0, limit) : projects;
  const hidden = projects.slice(shown.length);
  const answer = projectsAnswer(projects);
  return (
    <CardFrame>
      <div className="@container">
        <CardHeader right="by rank">Projects</CardHeader>
        <CardAnswer tail={answer.tail}>{answer.head}</CardAnswer>
        {shown.map((p) => (
          <ProjectRow key={p.id} project={p} onOpen={onOpen} />
        ))}
        {hidden.length > 0 && <MoreLine>{moreLine(hidden)}</MoreLine>}
      </div>
    </CardFrame>
  );
}

/** The card path's entry: the same widget cut to CARD_ROWS. */
export function ProjectsCard(props: Omit<ProjectsWidgetProps, "limit">) {
  return <ProjectsWidget {...props} limit={CARD_ROWS} />;
}
