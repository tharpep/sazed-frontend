import type { Project, ProjectLines } from "@/api/projects";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { Dot } from "../map/Dot";
import { COLUMNS_CLASS } from "./columns";
import { LineCell } from "./LineCell";
import { datedNext, halfNote, halfSaid, halfTone, landedNote, moreWaiting, waitingElsewhere } from "./model";
import { NextCell } from "./NextCell";
import { Squares } from "./Squares";

const NAME_CLASS =
  "h-auto min-h-10 w-full min-w-0 shrink justify-between gap-3 rounded-md border-0 p-0 text-left whitespace-normal after:absolute after:inset-0 hover:bg-transparent active:not-aria-[haspopup]:translate-y-0 phone:min-h-11 pointer-coarse:min-h-11 @min-[44rem]:min-h-11 @min-[44rem]:flex-col @min-[44rem]:items-start @min-[44rem]:justify-center @min-[44rem]:gap-1.5";

interface LinesProps {
  lines: ProjectLines;
  more: number;
  elsewhere: string | null;
  phone: boolean;
  onOpen: () => void;
}

function Lines({ lines, more, elsewhere, phone, onOpen }: LinesProps) {
  const { landed, half, next } = lines;
  const tone = half && halfTone(half);
  return (
    <>
      <div className="min-w-0">
        {landed ? (
          <LineCell label="Landed" mark="done" text={landed.text} note={landedNote(landed, phone)} cardId={landed.card_id} />
        ) : (
          <LineCell label="Landed" mark="none" text="Nothing finished yet" cardId={null} />
        )}
      </div>
      <div className={cn("min-w-0", !half && "hidden @min-[44rem]:block")}>
        {half && tone ? (
          <LineCell
            label="Half done"
            mark={tone}
            text={half.text}
            note={halfNote(half, phone)}
            said={phone ? halfSaid(half) : undefined}
            moving={tone === "moving"}
            cardId={half.card_id}
          />
        ) : (
          <p className="text-body text-muted-foreground">Nothing half done</p>
        )}
      </div>
      <div className="min-w-0">
        <NextCell next={next} more={more} elsewhere={elsewhere} onOpenProject={onOpen} />
      </div>
    </>
  );
}

export function ProjectRow({ project, phone, onOpen }: { project: Project; phone: boolean; onOpen: (slug: string) => void }) {
  const open = () => onOpen(project.slug);
  return (
    <li
      data-project={project.slug}
      className={cn(
        "relative grid min-w-0 grid-cols-[minmax(0,1fr)] gap-y-1 border-t border-line pt-2 pb-3.5 hover:bg-raised/40 @min-[44rem]:items-center @min-[44rem]:py-[7px]",
        COLUMNS_CLASS
      )}
    >
      <Button variant="ghost" onClick={open} className={NAME_CLASS}>
        <b className="line-clamp-2 min-w-0 text-title font-semibold text-ink [overflow-wrap:anywhere]">{project.title}</b>
        {project.moved ? (
          <span className="flex shrink-0 items-center gap-2 @min-[44rem]:max-w-full @min-[44rem]:flex-wrap @min-[44rem]:gap-y-1">
            <Squares project={project} />
            <span className="flex items-center gap-1 text-caption font-normal text-ink-2 tabular-nums">
              <Dot />
              {project.moved.count} moved<span className="sr-only"> since your last visit</span>
            </span>
          </span>
        ) : (
          <Squares project={project} />
        )}
      </Button>
      {project.lines && (
        <Lines
          lines={{ ...project.lines, next: datedNext(project, project.lines.next) }}
          more={moreWaiting(project)}
          elsewhere={waitingElsewhere(project)}
          phone={phone}
          onOpen={open}
        />
      )}
    </li>
  );
}
