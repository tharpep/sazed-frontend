import type { ReactNode } from "react";

import { Fold, ListRow, ListSection } from "@/components/system";
import { Button } from "@/components/ui/button";
import { noteTitle } from "@/features/notes/links";
import { jobLine } from "@/features/home/phoneBrief";
import { sessionTitle } from "@/features/home/sessions";
import { ago } from "@/features/home/summary";

import type { OpenPanel } from "./panel";
import { TAP_CLASS } from "./rows";
import type { Morning } from "./useMorning";

interface RestSection {
  title: string;
  count: number | undefined;
  body: ReactNode;
}

export function sectionsOf(morning: Morning, onOpen: OpenPanel): RestSection[] {
  const merges = morning.lines?.brief.waiting.readyToMerge ?? [];
  const running = morning.working.length + morning.sessions.length;
  const toPlace = (title: string, place: string) => () => onOpen({ kind: "place", title, place });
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
                key={job.job_id ?? job.title}
                flush
                title={job.title}
                description={jobLine(job)}
                onClick={toPlace(job.title, "the job")}
              />
            ))}
            {morning.sessions.map((session) => (
              <ListRow
                key={session.session_id}
                flush
                title={sessionTitle(session)}
                description={session.doing ?? undefined}
                onClick={toPlace(sessionTitle(session), "the session")}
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
              <ListRow key={card.id} flush title={card.title} description="Ready to merge" onClick={toPlace(card.title, "the pull request")} />
            ))}
            {morning.plansToApprove.map((card) => (
              <ListRow key={card.id} flush title={card.title} description="Plan to approve" onClick={toPlace(card.title, "the plan")} />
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
                  title={noteTitle(note)}
                  meta={ago(note.time, morning.now)}
                  onClick={toPlace(noteTitle(note), "the note")}
                />
              ))}
            </ListSection>
          )}
          <Button variant="outline" className={`${TAP_CLASS} self-start`} onClick={toPlace("New note", "the box for a new note")}>
            New note
          </Button>
        </div>
      ),
    },
  ];
}

interface RestProps {
  morning: Morning;
  onOpen: OpenPanel;
}

export function RestInOne({ morning, onOpen }: RestProps) {
  const sections = sectionsOf(morning, onOpen);
  return (
    <Fold title="Running, approvals, notes">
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

export function RestInFolds({ morning, onOpen }: RestProps) {
  return (
    <div className="flex flex-col gap-2">
      {sectionsOf(morning, onOpen).map((section) => (
        <Fold key={section.title} title={section.title} summary={section.count}>
          {section.body}
        </Fold>
      ))}
    </div>
  );
}
