import { useEffect, useState } from "react";

import type { SessionLink } from "@/api/projects";
import { cn } from "@/lib/utils";
import type { SessionAgent } from "@/api/sessions";
import { AgentRows, HostChip, RunGlyph } from "@/features/home/AgentSteps";
import { useSessionDetail } from "@/features/home/sessionDetail";
import { agentName, heardOf, isWarn, sourceWord, statusWord } from "@/features/home/sessions";
import { clockOf } from "@/features/home/shipped";
import { fromSession } from "@/features/steps/model";
import { TrailMap } from "@/features/steps/Trail";
import { sessionLabel } from "@/widgets/projectWork";

function AgentTrail({ agent }: { agent: SessionAgent }) {
  const live = agent.state === "running";
  const steps = fromSession(agent.steps, live);
  if (steps.length === 0) return <p className="text-meta text-muted-foreground">{live ? "No steps yet" : "No steps kept"}</p>;
  return <TrailMap run={{ steps, state: live ? "working" : "still" }} />;
}

/** What the card's live session is doing now, and its agents (mockup h-sheet-live). `liveId` comes
 * from the command poll and wins over the card's board snapshot, which can be minutes old; an
 * "ended" snapshot counts only when no live session names the card. */
export function SessionNow({
  liveId,
  link,
  named,
}: {
  liveId: string | null;
  link: SessionLink | null;
  /** The sheet's session line already names the session, so Now leaves its name out. */
  named: boolean;
}) {
  const id = liveId ?? link?.session_id ?? null;
  const ended = !liveId && link?.session_status === "ended";
  const { detail, error } = useSessionDetail(ended ? null : id);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => setPicked(null), [id]);

  if (!id) return null;
  const status = detail?.status ?? (liveId ? "" : (link?.session_status ?? ""));
  const heard = heardOf(detail?.last_heard_at ?? link?.last_heard_at, status);
  const doing = detail?.doing ?? link?.doing;
  const name = `Claude Code session ${sessionLabel(id)}`;

  if (ended) {
    return (
      <p className="text-meta text-muted-foreground">
        {named ? "The session" : name} ended · {heard.text}
      </p>
    );
  }

  const word = statusWord(status);
  const main = detail?.agents.find((a) => a.agent_id === null);
  const helpers = detail?.agents.filter((a) => a.agent_id !== null) ?? [];
  const helper = helpers.find((a) => a.agent_id === picked);
  const meta = [
    !named && name,
    detail?.host && <HostChip key="host" host={detail.host} />,
    detail && `started ${clockOf(detail.started_at)}`,
    word && word !== "not heard from" && word,
    <span key="heard" className={cn(heard.warn && "text-warn")}>
      {heard.warn && "not heard from, "}
      {heard.text.replace(/^last /, "")}
    </span>,
  ].filter(Boolean);
  return (
    <section aria-label="Now" className="flex flex-col gap-1.5">
      <h3 className="text-sm font-medium text-ink">Now</h3>
      <div className="grid grid-cols-[18px_minmax(0,1fr)] items-start gap-x-2">
        <span className="flex h-5 items-center justify-center">
          <RunGlyph state={status} warn={isWarn(status)} />
        </span>
        <p className="text-body [overflow-wrap:anywhere] text-ink">
          <span className="font-medium">{doing || (word ? `Session ${word}` : "Working")}</span>
          {doing && sourceWord(detail?.doing_source) && <span className="text-meta text-muted-foreground"> · {sourceWord(detail?.doing_source)}</span>}
        </p>
      </div>
      <p className="text-caption [overflow-wrap:anywhere] text-muted-foreground">
        {meta.map((part, i) => (
          <span key={i}>
            {i > 0 && " · "}
            {part}
          </span>
        ))}
      </p>
      {!detail && error && (
        <p className="text-caption text-muted-foreground">
          {error === "gone" ? "Sazed no longer has this session's steps." : "Couldn't load this session's agents. Trying again shortly."}
        </p>
      )}
      {detail?.question && (
        <div className="rounded-[10px] border border-warn/70 px-3 py-2.5">
          <p className="text-meta font-medium text-warn">Needs you</p>
          <p className="text-meta [overflow-wrap:anywhere] text-ink">{detail.question.text || "A question is waiting in the terminal."}</p>
          <p className="mt-0.5 text-caption text-muted-foreground">Asked {clockOf(detail.question.asked_at)}. Answer it in Claude Code.</p>
        </div>
      )}
      {main && <AgentTrail key={id} agent={main} />}
      {detail && <AgentRows agents={helpers} onOpen={(a) => setPicked((cur) => (cur === a.agent_id ? null : a.agent_id))} className="ml-2" />}
      {helper && (
        <div className="mt-1 flex flex-col gap-2">
          <h4 className="text-meta font-medium text-ink">{agentName(helper)}</h4>
          <AgentTrail key={helper.agent_id} agent={helper} />
        </div>
      )}
    </section>
  );
}
