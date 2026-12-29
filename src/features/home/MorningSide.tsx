import { Fold, ListRow, ListSection } from "@/components/system";
import { toneDot, type Tone } from "@/components/system/tone";
import { cn } from "@/lib/utils";

import { useHomeFolds } from "./folds";
import { StillLine } from "./Group";
import { ProjectsBox } from "./HomeSide";
import { openWork, quietWarning, sectionsOf } from "./MorningRest";
import { TryAgain } from "./MorningRows";
import { jobLine } from "./phoneBrief";
import { sessionTitle, span } from "./sessions";
import type { Open } from "./targets";
import type { Morning } from "./useMorning";

interface SideProps {
  morning: Morning;
  onOpen: Open;
}

const Dot = ({ tone }: { tone: Tone }) => <span aria-hidden="true" className={cn("ml-1 size-2 rounded-full", toneDot[tone])} />;

const minutes = (seconds: number) => span(new Date(0).toISOString(), seconds * 1000);

function Running({ morning, onOpen }: SideProps) {
  const { working, sessions, now } = morning;
  const count = working.length + sessions.length;
  const stale = morning.sessionHealth?.stale_card_ids.length ?? 0;
  if (count + stale === 0) {
    return <StillLine title="Running" text={morning.runningKnown ? "Nothing is running." : "Couldn't load what is running."} />;
  }
  return (
    <Fold title="Running" summary={count} defaultOpen>
      <div className="-mx-3 -my-2 divide-y divide-line md:-mx-4">
        {working.map((job) => (
          <ListRow
            key={job.job_id ?? `${job.plan}:${job.task}`}
            wrap
            leading={<Dot tone={job.status === "running" ? "accent" : "neutral"} />}
            title={job.title}
            description={job.status === "running" ? jobLine(job) : "Waiting to start"}
            meta={job.status === "running" ? minutes(job.elapsed_s) : undefined}
            onClick={() => openWork(job, onOpen)}
          />
        ))}
        {sessions.map((session) => {
          const quiet = quietWarning(session, now);
          return (
            <ListRow
              key={session.session_id}
              wrap
              leading={<Dot tone={session.question || quiet ? "warn" : session.status === "running" ? "accent" : "neutral"} />}
              title={sessionTitle(session)}
              description={quiet ?? (session.question ? "Waiting for your answer" : (session.doing ?? undefined))}
              meta={span(session.started_at, now.getTime())}
              onClick={() => onOpen({ kind: "session", session })}
            />
          );
        })}
        {stale > 0 && (
          <ListRow
            wrap
            leading={<Dot tone="warn" />}
            title={
              <span className="font-normal text-warn">
                {stale} {stale === 1 ? "card says" : "cards say"} “being built” with no session
              </span>
            }
            onClick={() => onOpen({ kind: "stale" })}
          />
        )}
      </div>
    </Fold>
  );
}

function Projects({ morning }: { morning: Morning }) {
  const { fold } = useHomeFolds();
  if (morning.projects === null) {
    return (
      <ListSection>
        <ListRow flush wrap title="Couldn't load your projects." action={<TryAgain morning={morning} />} />
      </ListSection>
    );
  }
  return <ProjectsBox projects={morning.projects} fold={fold("projects")} />;
}

export function MorningSide({ morning, onOpen }: SideProps) {
  return (
    <aside aria-label="Running and projects" className="flex min-w-0 flex-col gap-3">
      <Running morning={morning} onOpen={onOpen} />
      <Projects morning={morning} />
      {sectionsOf(morning, onOpen)
        .filter((section) => section.title !== "Running")
        .map((section) => (
          <Fold key={section.title} title={section.title} summary={section.count}>
            {section.body}
          </Fold>
        ))}
    </aside>
  );
}
