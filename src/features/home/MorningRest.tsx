import type { ReactNode } from "react";

import type { WorkingJob } from "@/api/command";
import type { Session } from "@/api/sessions";
import { Fold, ListRow, ListSection } from "@/components/system";
import { Button } from "@/components/ui/button";
import { noteTitle } from "@/features/notes/links";

import { TAP_CLASS } from "./MorningRows";
import { jobLine } from "./phoneBrief";
import { heardOf, isWarn, sessionTitle, statusWord } from "./sessions";
import { ago } from "./summary";
import type { Open } from "./targets";
import type { Morning } from "./useMorning";

interface RestSection {
  title: string;
  count: number | undefined;
  body: ReactNode;
}

export function openWork(job: WorkingJob, onOpen: Open) {
  if (job.job_id) onOpen({ kind: "job", id: job.job_id });
  else if (job.plan) onOpen({ kind: "dispatch", plan: job.plan });
}

export function quietWarning(session: Session, now: Date): ReactNode {
  if (!isWarn(session.status)) return null;
  const heard = heardOf(session.last_heard_at, session.status, now.getTime());
  return (
    <span className="text-warn">
      {statusWord(session.status)} · {heard.text}
    </span>
  );
}

export function sectionsOf(morning: Morning, onOpen: Open): RestSection[] {
  const merges = morning.lines?.brief.waiting.readyToMerge ?? [];
  const running = morning.working.length + morning.sessions.length;
  return [
    {
      title: "Running",
      count: morning.runningKnown ? running : undefined,
      body:
        running === 0 ? (
          <p className="text-meta text-ink-2">{morning.runningKnown ? "Nothing is running." : "Couldn't load what is running."}</p>
        ) : (
          <ListSection>
            {morning.working.map((job) => (
              <ListRow
                key={job.job_id ?? `${job.plan}:${job.task}`}
                flush
                wrap
                title={job.title}
                description={jobLine(job)}
                onClick={() => openWork(job, onOpen)}
              />
            ))}
            {morning.sessions.map((session) => (
              <ListRow
                key={session.session_id}
                flush
                wrap
                title={sessionTitle(session)}
                description={quietWarning(session, morning.now) ?? session.doing ?? undefined}
                onClick={() => onOpen({ kind: "session", session })}
              />
            ))}
          </ListSection>
        ),
    },
    {
      title: "Approvals",
      count: morning.runningKnown ? morning.plansToApprove.length + merges.length : undefined,
      body:
        morning.plansToApprove.length + merges.length === 0 ? (
          <p className="text-meta text-ink-2">{morning.runningKnown ? "No plan to approve and nothing to merge." : "Couldn't load approvals."}</p>
        ) : (
          <ListSection>
            {merges.map((card) => (
              <ListRow key={card.id} flush wrap title={card.title} description="Ready to merge" onClick={() => onOpen({ kind: "pull", card })} />
            ))}
            {morning.plansToApprove.map((card) => (
              <ListRow key={card.id} flush wrap title={card.title} description="Plan to approve" onClick={() => onOpen({ kind: "card", card })} />
            ))}
          </ListSection>
        ),
    },
    {
      title: "Notes",
      count: morning.notes?.length,
      body: (
        <div className="flex flex-col gap-2">
          {morning.notes === null && <p className="text-meta text-ink-2">Couldn't load your notes.</p>}
          {morning.notes && morning.notes.length > 0 && (
            <ListSection>
              {morning.notes.map((note) => (
                <ListRow
                  key={note.path}
                  flush
                  wrap
                  title={noteTitle(note)}
                  meta={ago(note.time, morning.now)}
                  onClick={() => onOpen({ kind: "note", path: note.path })}
                />
              ))}
            </ListSection>
          )}
          <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={() => onOpen({ kind: "newNote" })}>
            New note
          </Button>
        </div>
      ),
    },
  ];
}

interface RestProps {
  morning: Morning;
  onOpen: Open;
}

export function RestInOne({ morning, onOpen }: RestProps) {
  const sections = sectionsOf(morning, onOpen);
  return (
    <Fold title="Running, approvals, notes" className="not-has-data-[panel-open]:mr-(--capture-space)">
      <div className="flex flex-col gap-4 py-1">
        {sections.map((section) => (
          <section key={section.title} className="flex flex-col gap-1.5">
            <h2 className="text-meta text-muted-foreground">{section.title}</h2>
            {section.body}
          </section>
        ))}
      </div>
    </Fold>
  );
}
