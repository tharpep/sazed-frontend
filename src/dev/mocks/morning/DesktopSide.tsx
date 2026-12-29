import { useState } from "react";

import { Fold, ListRow } from "@/components/system";
import { toneDot, type Tone } from "@/components/system/tone";
import { StillLine } from "@/features/home/Group";
import { ProjectsBox } from "@/features/home/HomeSide";
import { jobLine } from "@/features/home/phoneBrief";
import { sessionTitle, span } from "@/features/home/sessions";
import { cn } from "@/lib/utils";

import type { OpenPanel } from "./panel";
import { sectionsOf } from "./rest";
import type { Morning } from "./useMorning";

interface SideProps {
  morning: Morning;
  onOpen: OpenPanel;
}

const Dot = ({ tone }: { tone: Tone }) => <span aria-hidden="true" className={cn("ml-1 size-2 rounded-full", toneDot[tone])} />;

const minutes = (seconds: number) => span(new Date(0).toISOString(), seconds * 1000);

function Running({ morning, onOpen }: SideProps) {
  const { working, sessions, now } = morning;
  const count = working.length + sessions.length;
  const stale = morning.sessionHealth?.stale_card_ids.length ?? 0;
  const toPlace = (title: string, place: string) => () => onOpen({ kind: "place", title, place });
  if (count + stale === 0) {
    return <StillLine title="Running" text={morning.runningKnown ? "Nothing is running." : "Couldn't load what is running."} />;
  }
  return (
    <Fold title="Running" summary={count} defaultOpen>
      <div className="-mx-3 -my-2 divide-y divide-line md:-mx-4">
        {working.map((job) => (
          <ListRow
            key={job.job_id ?? job.title}
            leading={<Dot tone={job.status === "running" ? "accent" : "neutral"} />}
            title={job.title}
            description={job.status === "running" ? jobLine(job) : "Waiting to start"}
            meta={job.status === "running" ? minutes(job.elapsed_s) : undefined}
            onClick={toPlace(job.title, "the job")}
          />
        ))}
        {sessions.map((session) => (
          <ListRow
            key={session.session_id}
            leading={<Dot tone={session.question ? "warn" : session.status === "running" ? "accent" : "neutral"} />}
            title={sessionTitle(session)}
            description={session.question ? "Waiting for your answer" : (session.doing ?? undefined)}
            meta={span(session.started_at, now.getTime())}
            onClick={toPlace(sessionTitle(session), "the session")}
          />
        ))}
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
  const [open, setOpen] = useState(true);
  if (morning.projects === null) return <StillLine title="Projects" text="Couldn't load your projects." />;
  return <ProjectsBox projects={morning.projects} fold={{ open, onOpenChange: setOpen }} />;
}

export function DesktopSide({ morning, onOpen }: SideProps) {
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
