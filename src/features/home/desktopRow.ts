import type { NeedsCard, WorkingJob } from "@/api/command";
import type { ProjectCard } from "@/api/projects";
import type { Session } from "@/api/sessions";
import { TYPE_LABEL } from "@/features/backlog/format";
import { mergeCallLine, oldSnapshotText, prName } from "@/features/backlog/proof";
import { mergeLabelOf } from "@/widgets/mergeCall";
import { cardPrRef, sessionLabel } from "@/widgets/projectWork";

import { askBody, failedWord, jobLine } from "./phoneBrief";
import type { Row } from "./desktopList";
import { dispatchPlan } from "./NeedsYou";
import { heardOf, isWarn, sessionTitle, span, statusWord } from "./sessions";
import { clock } from "./steps";
import { clockOf } from "./shipped";
import { ago } from "./summary";

export interface RowView {
  title: string;
  line: string;
  meta: string;
  tag: string | null;
  body: string | null;
  facts: [string, string][];
  mergeLabel?: { label: string; pr: string };
  snapshotWarn?: string;
}

const AGENT: Record<WorkingJob["agent"], string> = { claude: "Claude Code", agy: "agy" };

const shortRepo = (repo: string | null | undefined): string | null => repo?.split("/").pop() ?? null;

const present = (rows: [string, string | null | undefined][]): [string, string][] =>
  rows.flatMap(([label, value]) => (value ? [[label, value] as [string, string]] : []));

function planWhere(card: ProjectCard): string {
  return [card.plan_section && `Section ${card.plan_section}`, card.plan_version != null && `v${card.plan_version}`]
    .filter(Boolean)
    .join(", ");
}

function cardFacts(card: NeedsCard): [string, string][] {
  const pullRequest = card.pr ? prName(card.pr) : card.pr_number != null && card.repo ? `${shortRepo(card.repo)}#${card.pr_number}` : null;
  const checks = card.pr?.checks;
  return present([
    ["Repo", card.repo],
    ["Plan", dispatchPlan(card)],
    ["Pull request", pullRequest],
    ["Checks", checks && checks.total > 0 ? `${checks.passed} of ${checks.total} passed` : null],
    ["Updated", `${ago(card.updated_at)} ago`],
    ["Job", card.job_id],
  ]);
}

function mergeExtras(card: NeedsCard): Pick<RowView, "mergeLabel" | "snapshotWarn"> {
  const label = mergeLabelOf(card);
  if (!label || !card.pr) return {};
  const old = oldSnapshotText(card.pr);
  return { mergeLabel: { label, pr: prName(card.pr) }, ...(old && { snapshotWarn: `snapshot ${old}` }) };
}

function sessionView(session: Session, title: string, body: string | null, meta: string): RowView {
  return {
    title,
    line: body ?? "",
    meta,
    tag: session.project?.title ?? shortRepo(session.repo),
    body,
    facts: present([
      ["Repo", session.repo],
      ["Branch", session.branch],
      ["Started", span(session.started_at) && `${span(session.started_at)} ago`],
      ["Last heard", heardOf(session.last_heard_at, session.status).text],
      ["Session", sessionLabel(session.session_id)],
    ]),
  };
}

export function rowView(row: Row, projectOf: ReadonlyMap<string, string>): RowView {
  const source = row.source;
  const project = (card: ProjectCard | NeedsCard) => (card.workstream_id ? projectOf.get(card.workstream_id) : undefined);
  switch (source.kind) {
    case "ask": {
      const { ask } = source;
      if (ask.reply === "session") {
        return sessionView(ask.session, ask.title, askBody(ask), ask.session.question ? ago(ask.session.question.asked_at) : "");
      }
      const { card } = ask;
      return {
        title: ask.title,
        line: askBody(ask),
        meta: ago(card.updated_at),
        tag: project(card) ?? card.repo,
        body: askBody(ask),
        facts: cardFacts(card),
      };
    }
    case "stuck": {
      const { card } = source;
      const text = card.question ?? card.next;
      return { title: card.title, line: text, meta: ago(card.updated_at), tag: project(card) ?? card.repo, body: text || null, facts: cardFacts(card) };
    }
    case "failed":
    case "done": {
      const { job } = source;
      return {
        title: job.title,
        line: source.kind === "failed" ? failedWord(job) : (job.repo ?? ""),
        meta: ago(job.finished_at),
        tag: job.repo,
        body: source.kind === "failed" ? failedWord(job) : null,
        facts: present([["Repo", job.repo], ["Finished", clockOf(job.finished_at)], ["Job", job.job_id]]),
      };
    }
    case "shipped": {
      const { card } = source;
      return {
        title: card.title,
        line: cardPrRef(card) ?? "Marked done",
        meta: card.done_at ? ago(card.done_at) : "",
        tag: project(card) ?? card.repo,
        body: card.next || null,
        facts: present([
          ["Repo", card.repo],
          ["Pull request", cardPrRef(card)],
          ["Shipped", card.done_at ? clockOf(card.done_at) : null],
          ["Job", card.job_id],
        ]),
      };
    }
    case "merge": {
      const { card } = source;
      const text = card.pr ? mergeCallLine(card.pr) : card.next;
      return {
        title: card.title,
        line: text,
        meta: ago(card.updated_at),
        tag: project(card) ?? card.repo,
        body: text || null,
        facts: cardFacts(card),
        ...mergeExtras(card),
      };
    }
    case "plan": {
      const { card } = source;
      const where = planWhere(card);
      const text = `${where ? `${where}. ` : ""}Approving does not start it.`;
      return {
        title: card.title,
        line: card.next || text,
        meta: ago(card.updated_at),
        tag: project(card) ?? card.repo,
        body: text,
        facts: present([["Repo", card.repo], ["Plan section", card.plan_section], ["Plan version", card.plan_version != null ? `v${card.plan_version}` : null], ["Updated", `${ago(card.updated_at)} ago`]]),
      };
    }
    case "job": {
      const { job } = source;
      const queued = job.status === "queued";
      return {
        title: job.title,
        line: jobLine(job),
        meta: queued ? "queued" : clock(job.elapsed_s),
        tag: job.repo ?? (job.plan ? `plan ${job.plan}` : null),
        body: jobLine(job) || null,
        facts: present([
          ["Repo", job.repo],
          ["Plan", job.plan],
          ["Agent", [AGENT[job.agent], job.model].filter(Boolean).join(" · ")],
          [queued ? "Status" : "Running for", queued ? "Queued" : clock(job.elapsed_s)],
          ["Job", job.job_id],
        ]),
      };
    }
    case "session": {
      const { session } = source;
      const heard = heardOf(session.last_heard_at, session.status);
      const quiet = isWarn(session.status);
      const text = quiet ? `${statusWord(session.status)} · ${heard.text}` : (session.doing ?? heard.text);
      return sessionView(session, sessionTitle(session), text, span(session.started_at));
    }
    case "ready": {
      const { item } = source;
      const repos = item.repos.map((r) => r.replace(/^[^/]+\//, ""));
      return {
        title: item.title,
        line: [TYPE_LABEL[item.type], repos.join(", "), item.effort].filter(Boolean).join(" · "),
        meta: item.rank != null ? `#${item.rank}` : "",
        tag: repos[0] ?? null,
        body: item.why || item.summary || null,
        facts: present([["Type", TYPE_LABEL[item.type]], ["Repo", repos.join(", ")], ["Effort", item.effort], ["Impact", item.impact]]),
      };
    }
  }
}
