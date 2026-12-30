import type { LineGroup, Project } from "@/api/projects";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, type RefObject } from "react";

import { count } from "../map/words";
import { ColumnHeads } from "./ColumnHeads";
import { GROUPS, summaryLine, waitsForYou, type Grouped } from "./model";
import { ProjectRow } from "./ProjectRow";

export type Folds = Partial<Record<LineGroup, boolean>>;

interface ProjectListProps {
  grouped: Grouped;
  phone: boolean;
  folds: Folds;
  onFold: (group: LineGroup, open: boolean) => void;
  onOpen: (slug: string) => void;
  place: RefObject<number>;
}

export function ProjectList({ grouped, phone, folds, onFold, onOpen, place }: ProjectListProps) {
  const root = useRef<HTMLDivElement>(null);
  const scroller = () => root.current?.closest<HTMLElement>(".overflow-y-auto");
  useLayoutEffect(() => {
    const found = scroller();
    if (found) found.scrollTop = place.current;
  }, []);
  const open = (slug: string) => {
    place.current = scroller()?.scrollTop ?? 0;
    onOpen(slug);
  };
  const rows = (projects: Project[]) => (
    <ul>
      {projects.map((p) => (
        <ProjectRow key={p.id} project={p} phone={phone} onOpen={open} />
      ))}
    </ul>
  );
  return (
    <div ref={root} className="@container flex min-w-0 flex-col">
      {summaryLine(grouped) && <ColumnHeads />}
      {GROUPS.map(({ id, title }) => {
        const projects = grouped[id];
        if (!projects.length) return null;
        if (id !== "rest" && !(id === "open" && phone))
          return (
            <section key={id} aria-label={title}>
              <h3 className="pt-3.5 pb-1 text-meta font-medium text-ink-2">{title}</h3>
              {rows(projects)}
            </section>
          );
        const waiting = id === "rest" ? projects.filter(waitsForYou).length : 0;
        return (
          <Collapsible key={id} open={folds[id] ?? false} onOpenChange={(open) => onFold(id, open)} className="mt-3">
            <CollapsibleTrigger className="group flex min-h-11 w-full min-w-0 flex-wrap items-center gap-x-2 border-t border-line text-left text-body font-medium text-ink">
              <ChevronRight
                aria-hidden="true"
                className="size-4 text-muted-foreground transition-transform group-data-[panel-open]:rotate-90 motion-reduce:transition-none"
              />
              {title} <span className="text-meta font-normal text-muted-foreground tabular-nums">{projects.length}</span>
              {waiting > 0 && <span className="text-meta font-normal text-warn"> {count(waiting, "waits", "wait")} for you</span>}
            </CollapsibleTrigger>
            <CollapsibleContent>{rows(projects)}</CollapsibleContent>
          </Collapsible>
        );
      })}
    </div>
  );
}
