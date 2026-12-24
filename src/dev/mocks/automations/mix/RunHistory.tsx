import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ListSection } from "@/components/system";
import { cn } from "@/lib/utils";
import type { AgentStep, AutomationRun } from "@/api/automations";
import { StatusIcon } from "./StatusIcon";
import { RUN_LABEL, runTone, shortWhen } from "./format";

const SHORT_TEXT = 120;
const DELIVERED_NAME: Record<string, string> = { pushover: "Pushover" };

interface Props {
  runs: AutomationRun[];
  timezone: string;
  onOpenSession: (sessionId: string) => void;
}

export function RunHistory({ runs, timezone, onOpenSession }: Props) {
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  if (runs.length === 0) return <p className="text-meta text-muted-foreground">Hasn't run yet.</p>;

  return (
    <section aria-label="Run history" className="shrink-0">
      <ListSection>
        {runs.map((r, i) => {
          const isOpen = toggled[r.id] ?? i === 0;
          return (
            <Run
              key={r.id}
              run={r}
              timezone={timezone}
              open={isOpen}
              onToggle={() => setToggled((t) => ({ ...t, [r.id]: !isOpen }))}
              onOpenSession={onOpenSession}
            />
          );
        })}
      </ListSection>
    </section>
  );
}

interface RunProps {
  run: AutomationRun;
  timezone: string;
  open: boolean;
  onToggle: () => void;
  onOpenSession: (sessionId: string) => void;
}

function Run({ run: r, timezone, open, onToggle, onOpenSession }: RunProps) {
  const text = [r.error, r.output].filter(Boolean).join("\n\n");
  const long = text.length > SHORT_TEXT || text.includes("\n");
  const approval = r.status === "needs_approval";
  const facts = [
    r.triggered_by === "manual" && "Run manually",
    r.delivered.length > 0 && `Sent to ${r.delivered.map((d) => DELIVERED_NAME[d] ?? d).join(", ")}`,
  ].filter(Boolean);

  return (
    <div className="grid grid-cols-[1rem_minmax(0,1fr)] gap-x-2.5 px-3 py-2.5">
      <span className="flex h-5 items-center">
        <StatusIcon status={r.status} />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className={cn("text-body font-medium", r.status === "error" ? runTone(r.status) : "text-ink")}>
            {RUN_LABEL[r.status]}
          </span>
          <span className="text-caption text-muted-foreground tabular-nums">{shortWhen(r.started_at, timezone)}</span>
        </div>
        {facts.length > 0 && <p className="text-caption text-muted-foreground">{facts.join(" · ")}</p>}
        {r.steps && r.steps.length > 0 && <Steps steps={r.steps} />}
        {text && (
          <p className={cn("text-meta whitespace-pre-wrap text-ink-2 [overflow-wrap:anywhere]", long && !open && "line-clamp-2")}>
            {long && !open ? text.replace(/\n{2,}/g, "\n") : text}
          </p>
        )}
        {(long || r.session_id) && (
          <div className="flex flex-wrap items-center gap-2">
            {r.session_id && (
              <Button
                variant={approval ? "default" : "outline"}
                size="sm"
                className="h-11 px-3 desk:h-7"
                onClick={() => onOpenSession(r.session_id!)}
              >
                {approval ? "Open session to approve" : "Open session"}
              </Button>
            )}
            {long && (
              <Button variant="ghost" size="sm" className="h-11 px-3 desk:h-7" aria-expanded={open} onClick={onToggle}>
                {open ? "Show less" : "Show all"}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Steps({ steps }: { steps: AgentStep[] }) {
  const tone = (s: AgentStep) => cn(s.status === "error" && "text-err", s.status === "paused" && "font-medium text-ink");
  return (
    <div className="text-caption text-muted-foreground">
      <p>
        {steps.map((s, i) => (
          <span key={i} title={s.detail}>
            {i > 0 && " → "}
            <span className={tone(s)}>
              {s.name}
              {s.status !== "ok" && ` (${s.status})`}
            </span>
          </span>
        ))}
      </p>
      {steps.map(
        (s, i) =>
          s.status !== "ok" &&
          s.detail && (
            <p key={i} className={tone(s)}>
              {s.name}: {s.detail}
            </p>
          )
      )}
    </div>
  );
}
