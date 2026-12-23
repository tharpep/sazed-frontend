import { useState } from "react";

import { approvePlan } from "@/api/backlog";
import type { NeedsCard } from "@/api/command";
import { errorText } from "@/api/homelab";
import type { ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";
import { Facts, StatusPill } from "@/components/system";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { openCardSheet } from "@/features/backlog/CardSheet";
import { backlogId } from "@/features/backlog/stages";
import { cn } from "@/lib/utils";

import { CardActions } from "./CardActions";
import type { Row, RowSource } from "./desktopList";
import { rowView } from "./desktopRow";
import { openBacklogItem, openDispatch } from "./homeNav";
import { dispatchPlan } from "./NeedsYou";
import { askSheet, prLink } from "./phoneBrief";

interface DetailProps {
  row: Row | null;
  projectOf: ReadonlyMap<string, string>;
  onChanged: () => void;
  onOpenJob: (jobId: string) => void;
  onOpenSession: (session: Session) => void;
}

function cardOf(source: RowSource): NeedsCard | ProjectCard | null {
  switch (source.kind) {
    case "ask":
      return source.ask.reply === "session" ? null : source.ask.card;
    case "stuck":
    case "merge":
    case "plan":
    case "shipped":
      return source.card;
    default:
      return null;
  }
}

function jobIdOf(source: RowSource): string | null {
  if (source.kind === "failed" || source.kind === "done") return source.job.job_id;
  if (source.kind === "job") return source.job.job_id ?? null;
  return cardOf(source)?.job_id ?? null;
}

function ApprovePlan({ id, onChanged }: { id: string; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function approve() {
    setBusy(true);
    setError(null);
    try {
      await approvePlan(id);
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button disabled={busy} onClick={approve}>
        {busy ? "Approving…" : "Approve plan"}
      </Button>
      {error && (
        <p role="alert" className="basis-full text-meta text-err">
          {error}
        </p>
      )}
    </>
  );
}

function Actions({ row, onChanged, onOpenJob, onOpenSession }: Omit<DetailProps, "row" | "projectOf"> & { row: Row }) {
  const { source } = row;
  const card = cardOf(source);
  const jobId = jobIdOf(source);
  const needsCard =
    source.kind === "ask" && source.ask.reply !== "session" ? source.ask.card : source.kind === "stuck" || source.kind === "merge" ? source.card : null;
  const sheet = source.kind === "ask" && source.ask.reply !== "session" ? askSheet(source.ask) : null;
  const plan = needsCard ? dispatchPlan(needsCard) : source.kind === "job" && !source.job.job_id ? (source.job.plan ?? null) : null;
  const actions = needsCard ? needsCard.actions.filter((a) => source.kind !== "merge" || a.id !== "merge") : [];
  const hasCardActions = actions.length > 0 && sheet !== "plan";
  const pr = source.kind === "merge" ? prLink(source.card) : null;
  const main = !hasCardActions;
  const planId = source.kind === "plan" ? backlogId(source.card) : null;
  const session = source.kind === "session" ? source.session : source.kind === "ask" && source.ask.reply === "session" ? source.ask.session : null;

  return (
    <div className="flex flex-wrap items-start gap-2 pt-1">
      {pr && (
        <a href={pr} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "default" })}>
          Open pull request
        </a>
      )}
      {hasCardActions && needsCard && (
        <CardActions
          key={row.key}
          cardId={needsCard.id}
          actions={actions}
          onDone={onChanged}
          openText={sheet === "answer" ? "answer" : null}
          className={cn("[&>div]:justify-start", !pr && "w-full")}
        />
      )}
      {session && <Button onClick={() => onOpenSession(session)}>Open the session</Button>}
      {plan && (
        <Button variant={main ? "default" : "outline"} onClick={() => openDispatch(plan)}>
          Open the plan
        </Button>
      )}
      {planId && <ApprovePlan key={row.key} id={planId} onChanged={onChanged} />}
      {jobId && (
        <Button variant="outline" onClick={() => onOpenJob(jobId)}>
          Open job
        </Button>
      )}
      {card && card.kind === "item" && (
        <Button variant="outline" onClick={() => openCardSheet(card)}>
          Open card
        </Button>
      )}
      {source.kind === "ready" && (
        <Button variant="outline" onClick={() => openBacklogItem(source.item.id)}>
          Open card
        </Button>
      )}
    </div>
  );
}

export function HomeDetail({ row, projectOf, onChanged, onOpenJob, onOpenSession }: DetailProps) {
  if (!row) return <p className="px-8 py-6 text-meta text-muted-foreground">Nothing to show yet.</p>;
  const view = rowView(row, projectOf);
  return (
    <article className="flex max-w-[680px] flex-col gap-4 px-8 py-6">
      <div className="flex flex-wrap items-center gap-2 *:flex-none">
        <StatusPill tone={row.tone} pulse={row.state === "Running"}>
          {row.state}
        </StatusPill>
        {view.tag && <Badge variant="tag">{view.tag}</Badge>}
        {view.meta && <span className="text-caption text-muted-foreground">{view.meta}</span>}
      </div>
      <h2 className="text-title font-semibold [overflow-wrap:anywhere] text-ink">{view.title}</h2>
      {view.mergeLabel && (
        <p className="text-meta font-medium text-ink">
          {view.mergeLabel.label}
          <span className="font-normal text-muted-foreground"> · {view.mergeLabel.pr}</span>
        </p>
      )}
      {view.snapshotWarn && <p className="text-meta text-warn">{view.snapshotWarn}</p>}
      {view.body && <p className="text-body [overflow-wrap:anywhere] text-ink-2">{view.body}</p>}
      {view.facts.length > 0 && <Facts rows={view.facts} />}
      <Actions row={row} onChanged={onChanged} onOpenJob={onOpenJob} onOpenSession={onOpenSession} />
    </article>
  );
}
