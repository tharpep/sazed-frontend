import { jobCardId, type WorkingJob } from "@/api/command";
import type { Session, SessionAgent, SessionDetail } from "@/api/sessions";
import { cn } from "@/lib/utils";

import { CardActions } from "./CardActions";
import type { FoldState } from "./folds";
import { Group, MoreLink } from "./Group";
import { ageSince, DISPATCH_STALE_AFTER_S, heardLabel, isStale, JOB_STALE_AFTER_S } from "./heard";
import { goTo, openDispatch } from "./homeNav";
import { SessionRow } from "./SessionRow";
import { orderSessions } from "./sessions";
import { StepLine } from "./StepLine";
import { clock } from "./steps";

const AGENT: Record<WorkingJob["agent"], string> = { claude: "Claude Code", agy: "agy" };

function sub(job: WorkingJob): string {
  return (job.kind === "dispatch" ? [`plan ${job.plan}`, job.profile] : [job.repo, AGENT[job.agent], job.model])
    .filter(Boolean)
    .join(" · ");
}

function LastHeard({ at, graceS }: { at: string | null; graceS: number }) {
  const age = ageSince(at);
  return (
    <span className={cn("text-caption whitespace-nowrap", isStale(age, graceS) ? "text-warn" : "text-muted")}>
      {heardLabel(age)}
    </span>
  );
}

interface Props {
  jobs: WorkingJob[] | null;
  /** heartbeat_at per worker job id, from useHeartbeats. */
  heard: Record<string, string | null>;
  /** Live Claude Code sessions; undefined from a Sazed before slice 3. */
  sessions?: Session[];
  details?: Record<string, SessionDetail>;
  onOpenSession?: (session: Session) => void;
  onOpenAgent?: (session: Session, agent: SessionAgent) => void;
  onOpenJob: (jobId: string) => void;
  onChanged: () => void;
  fold: FoldState;
}

/** Running work, one row each. Home offers only Stop; Steer stays in the job sheet a tap away. */
export function Running({ jobs, heard, sessions, details, onOpenSession, onOpenAgent, onOpenJob, onChanged, fold }: Props) {
  const live = orderSessions(sessions ?? []);
  return (
    <Group
      name="Running"
      count={jobs ? jobs.length + live.length : null}
      empty="No agents are working."
      action={<MoreLink onClick={() => goTo({ hub: "agents", view: "runs" })}>All runs</MoreLink>}
      fold={fold}
    >
      <ul>
        {live.map((session) => (
          <SessionRow
            key={session.session_id}
            session={session}
            detail={details?.[session.session_id]}
            onOpen={() => onOpenSession?.(session)}
            onOpenAgent={(agent) => onOpenAgent?.(session, agent)}
          />
        ))}
        {(jobs ?? []).map((job) => {
          const open = job.job_id ? () => onOpenJob(job.job_id!) : job.plan ? () => openDispatch(job.plan!) : null;
          const stop = job.actions.filter((a) => a.id === "stop");
          return (
            <li
              key={job.job_id ?? `${job.plan}:${job.task}`}
              onClick={open ?? undefined}
              className={cn(
                "grid min-h-12 grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 px-1 py-2 sm:rounded-lg sm:px-3",
                open && "cursor-pointer sm:hover:bg-raised"
              )}
            >
              <span aria-hidden="true" className="flex justify-center">
                {job.status !== "queued" ? (
                  <span className="size-[11px] animate-spin rounded-full border-[1.5px] border-line border-t-ink motion-reduce:animate-none" />
                ) : (
                  <span className="size-[9px] rounded-full border-[1.5px] border-dashed border-muted" />
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-body font-medium text-ink">{job.title}</span>
                <span className="block truncate text-caption text-muted">{sub(job)}</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="flex flex-col items-end">
                  <span className="font-mono text-meta whitespace-nowrap text-muted tabular-nums">
                    {job.status === "queued" ? "queued" : clock(job.elapsed_s)}
                  </span>
                  {job.status === "running" && job.kind === "job" && job.job_id && job.job_id in heard && (
                    <LastHeard at={heard[job.job_id]} graceS={JOB_STALE_AFTER_S} />
                  )}
                  {/* A dispatch task that has never beaten sends null, and an older Sazed sends nothing: no line either way. */}
                  {job.status === "running" && job.kind === "dispatch" && job.heartbeat_at && (
                    <LastHeard at={job.heartbeat_at} graceS={DISPATCH_STALE_AFTER_S} />
                  )}
                </span>
                {job.job_id && stop.length > 0 && (
                  <CardActions cardId={jobCardId(job.job_id)} actions={stop} onDone={onChanged} touch />
                )}
              </span>
              {job.kind === "dispatch" && job.line && job.steps.length === 0 ? (
                <p className="col-span-2 col-start-2 truncate text-meta text-ink-2" title={job.line}>
                  {job.line}
                </p>
              ) : (
                job.steps[0] && <StepLine step={job.steps[0]} className="col-span-2 col-start-2" />
              )}
            </li>
          );
        })}
      </ul>
    </Group>
  );
}
