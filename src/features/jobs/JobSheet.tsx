import { useCallback, useEffect, useRef, useState } from "react";

import { jobCardId } from "@/api/command";
import { errorText } from "@/api/homelab";
import {
  ACTIVE_STATUSES,
  CONTINUABLE_STATUSES,
  approveJob,
  cancelJob,
  continueJob,
  getJob,
  resumeJob,
  type JobDetail,
} from "@/api/jobs";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Button } from "@/components/ui/button";
import { CardActions } from "@/features/home/CardActions";
import { ageSince, heardLabel, isStale } from "@/features/home/heard";
import { HowItWent } from "@/features/steps/HowItWent";
import { missesMiddle, stepsOfJob } from "@/features/steps/jobEvents";
import { fromJob } from "@/features/steps/model";
import { TrailMap } from "@/features/steps/Trail";
import { useLiveLoad } from "@/hooks/useLiveLoad";
import type { News } from "@/lib/liveStream";
import { cn } from "@/lib/utils";

import { DispatchPreview, fullPlan } from "./DispatchPreview";
import { KIND_LABEL, PAUSE_REASON, duration, panelStatus, requesterLabel, trailState, withoutAsk } from "./format";
import { Answer, Prompt, PullRequest, Question, Say, WentWrong } from "./JobParts";
import { runAgain } from "./runAgain";

interface Props {
  jobId: string | null;
  onClose: () => void;
  onChanged: () => void;
  onOpenJob: (id: string) => void;
}

const FOOTER_BUTTON = "h-11 min-w-24 px-4 desk:h-8";

export function JobSheet({ jobId, onClose, onChanged, onOpenJob }: Props) {
  const [job, setJob] = useState<JobDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [followUp, setFollowUp] = useState("");
  const shown = useRef(jobId);
  const sent = useRef(0);
  const applied = useRef(0);

  const load = useCallback(async () => {
    if (!jobId) return;
    const id = ++sent.current;
    const isNews = () => {
      if (shown.current !== jobId || id < applied.current) return false;
      applied.current = id;
      return true;
    };
    try {
      const next = await getJob(jobId);
      if (!isNews()) return;
      setJob(next);
      setError(null);
    } catch (err) {
      if (isNews()) setError(errorText(err));
    }
  }, [jobId]);

  useEffect(() => {
    shown.current = jobId;
    if (!jobId) return;
    setJob(null);
    setError(null);
    setFollowUp("");
    load();
  }, [jobId, load]);

  const ofThisJob = (news: News) =>
    (news.kind === "step" && news.job === jobId) || (news.kind === "activity" && news.event.refs?.job === jobId);
  useLiveLoad(load, { hears: ofThisJob, quickMs: 3000, slowMs: 15_000, enabled: !!job && ACTIVE_STATUSES.includes(job.status) });

  async function act(fn: () => Promise<unknown>) {
    const id = jobId;
    setBusy(true);
    try {
      await fn();
      await load();
      onChanged();
    } catch (err) {
      if (shown.current === id) setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function startNext(fn: (id: string) => Promise<JobDetail>) {
    const id = jobId;
    if (!id) return;
    setBusy(true);
    try {
      const next = await fn(id);
      onChanged();
      if (shown.current === id) onOpenJob(next.id);
    } catch (err) {
      if (shown.current === id) setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const say = {
    value: followUp,
    busy,
    onChange: setFollowUp,
    onSend: (words: string) => startNext((id) => continueJob(id, words)),
  };
  const again = job && runAgain(job);
  const dispatch = job?.kind === "dispatch";
  const active = !!job && ACTIVE_STATUSES.includes(job.status);
  const resumable = job?.status === "paused" && !dispatch;
  const status = job && panelStatus(job.status);
  const facts = job
    ? [KIND_LABEL[job.kind] ?? job.kind, job.model, requesterLabel(job.requested_by), duration(job.started_at, job.finished_at)].filter(Boolean)
    : [];

  const footer =
    job && (active || resumable || again) ? (
      <>
        {again && (
          <Button className={FOOTER_BUTTON} disabled={busy} onClick={() => startNext(again)}>
            Run it again
          </Button>
        )}
        {job.status === "needs_approval" && (
          <Button className={FOOTER_BUTTON} disabled={busy} onClick={() => act(() => approveJob(job.id))}>
            Approve
          </Button>
        )}
        {resumable && (
          <Button className={FOOTER_BUTTON} disabled={busy} onClick={() => startNext(resumeJob)}>
            Resume
          </Button>
        )}
        {(active || resumable) && (
          <Button variant="outline" className={FOOTER_BUTTON} disabled={busy} onClick={() => act(() => cancelJob(job.id))}>
            Cancel
          </Button>
        )}
      </>
    ) : undefined;

  return (
    <DetailPanel
      open={jobId !== null}
      title={job?.title ?? "Job"}
      description={
        status && (
          <>
            <span className={cn("font-medium", status.tone)}>{status.word}</span>
            {" · "}
            {facts.join(" · ")}
          </>
        )
      }
      onClose={onClose}
      footer={footer}
    >
      {error && <p className="text-meta text-err">{error}</p>}
      {!job && error && (
        <Button variant="outline" onClick={load} className="h-11 self-start desk:h-8">
          Try again
        </Button>
      )}
      {!job && !error && <p className="text-meta text-muted-foreground">Loading…</p>}
      {job && (
        <JobBody
          key={job.id}
          job={job}
          say={say}
          onOpenJob={onOpenJob}
          onSteered={() => {
            load();
            onChanged();
          }}
        />
      )}
    </DetailPanel>
  );
}

interface BodyProps {
  job: JobDetail;
  say: Pick<Parameters<typeof Say>[0], "value" | "busy" | "onChange" | "onSend">;
  onOpenJob: (id: string) => void;
  onSteered: () => void;
}

function Waiting({ job }: { job: JobDetail }) {
  const age = ageSince(job.heartbeat_at);
  if (job.status === "queued") return <p className="text-meta text-ink-2">Waiting for the worker…</p>;
  if (job.status === "needs_approval") return <p className="text-meta text-ink-2">Waiting for your approval.</p>;
  if (job.status === "running") return <p className={cn("text-meta first-letter:uppercase", isStale(age) ? "text-warn" : "text-muted-foreground")}>{heardLabel(age)}</p>;
  if (job.status !== "paused") return null;
  return (
    <p className="text-meta text-ink-2">
      Paused: {PAUSE_REASON[job.meta.pause_reason ?? ""] ?? job.error ?? "it was stopped"}.
      {job.kind !== "dispatch" && (job.meta.pr_url ? " Its work so far is on the draft PR." : " It hadn't changed any files yet.")}
    </p>
  );
}

function JobBody({ job, say, onOpenJob, onSteered }: BodyProps) {
  const dispatch = job.kind === "dispatch";
  const stopped = job.status === "failed" || job.status === "timed_out";
  const done = job.status === "succeeded";
  const result = job.result && withoutAsk(job.result, job.status === "needs_input" ? job.question : null, job.choices);
  const trail = { steps: fromJob(stepsOfJob(job), job.status === "running"), state: trailState(job.status) };
  const prompt = dispatch ? fullPlan(job) : job.prompt;
  const changed = job.meta.changed_files ?? [];
  const continues = !dispatch && job.status !== "needs_input" && CONTINUABLE_STATUSES.includes(job.status);
  return (
    <>
      {job.status === "needs_input" && !dispatch && <Question asks={job.question} choices={job.choices} {...say} />}
      {job.status === "needs_input" && dispatch && job.question && <p className="text-body font-medium text-ink">{job.question}</p>}
      {stopped && <WentWrong job={job} />}
      {!stopped && job.status !== "paused" && job.error && <p className="text-meta [overflow-wrap:anywhere] text-err">{job.error}</p>}
      <Waiting job={job} />
      {dispatch && <DispatchPreview job={job} />}
      {result && <Answer result={result} />}
      {done && !result && !job.meta.pr_url && <p className="text-body text-ink-2">It finished without saying what changed.</p>}
      <PullRequest job={job} onOpenJob={onOpenJob} />
      {changed.length > 0 && <p className="text-caption [overflow-wrap:anywhere] text-muted-foreground">Changed: {changed.join(", ")}</p>}
      {job.status === "running" && !dispatch && (
        <CardActions cardId={jobCardId(job.id)} actions={[{ id: "steer", label: "Steer", takes_text: true }]} touch onDone={onSteered} />
      )}
      {trail.steps.length > 0 && (done ? <HowItWent run={trail} took={duration(job.started_at, job.finished_at)} /> : <TrailMap run={trail} />)}
      {missesMiddle(job) && <p className="text-caption text-muted-foreground">This ran long. Some steps in the middle aren't here.</p>}
      {continues && (
        <Say
          label="What should it do next?"
          placeholder={done ? "What should it do next?" : "New directions: it carries on from where it stopped"}
          verb={done ? "Continue" : "Redirect"}
          {...say}
        />
      )}
      {prompt && <Prompt title={dispatch ? "The full plan" : "The prompt sent to the agent"} text={prompt} mono={dispatch} />}
    </>
  );
}
