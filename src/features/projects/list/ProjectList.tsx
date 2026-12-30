import { ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";

import type { Project } from "@/api/projects";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useNavStore } from "@/store/navStore";

import { count } from "../map/words";
import { ColumnHeads } from "./ColumnHeads";
import { readMemory, remember } from "./memory";
import { GROUPS, summaryLine, thingsWaiting, type Grouped, type ListGroup } from "./model";
import { ProjectRow } from "./ProjectRow";

interface ProjectListProps {
  grouped: Grouped;
  phone: boolean;
  onOpen: (slug: string) => void;
}

export function ProjectList({ grouped, phone, onOpen }: ProjectListProps) {
  const root = useRef<HTMLDivElement>(null);
  const retaps = useNavStore((s) => s.retaps);
  const [folds, setFolds] = useState(() => readMemory().folds ?? {});
  const scrollerOf = () => root.current?.closest<HTMLElement>(".overflow-y-auto");
  const keepPlace = () => remember({ place: { top: scrollerOf()?.scrollTop ?? 0, retaps } });
  useLayoutEffect(() => {
    const scroller = scrollerOf();
    if (!scroller) return;
    const { place } = readMemory();
    if (place && place.retaps === retaps && place.top > 0) scroller.scrollTop = place.top;
    scroller.addEventListener("scroll", keepPlace, { passive: true });
    return () => scroller.removeEventListener("scroll", keepPlace);
  }, []);
  const open = (slug: string) => {
    keepPlace();
    onOpen(slug);
  };
  const fold = (group: ListGroup, value: boolean) => {
    const next = { ...folds, [group]: value };
    setFolds(next);
    remember({ folds: next });
  };
  const rows = (projects: Project[]) => (
    <ul>
      {projects.map((p) => (
        <ProjectRow key={p.id} project={p} phone={phone} onOpen={open} />
      ))}
    </ul>
  );
  const shown = GROUPS.filter(({ id }) => grouped[id].length > 0);
  return (
    <div ref={root} className="@container flex min-w-0 flex-col">
      {summaryLine(grouped) && <ColumnHeads />}
      {shown.map(({ id, title }) => {
        const projects = grouped[id];
        const name = id === "plain" && shown[0].id === id ? "Projects" : title;
        if (id !== "rest" && !(id === "open" && phone))
          return (
            <section key={id} aria-label={name}>
              <h3 className="pt-3.5 pb-1 text-meta font-medium text-ink-2">{name}</h3>
              {rows(projects)}
            </section>
          );
        const waiting = id === "rest" ? projects.reduce((n, p) => n + thingsWaiting(p), 0) : 0;
        return (
          <section key={id} aria-label={title} className="mt-3">
            <Collapsible open={folds[id] ?? false} onOpenChange={(value) => fold(id, value)}>
              <h3 className="border-t border-line">
                <CollapsibleTrigger className="group flex min-h-11 w-full min-w-0 flex-wrap items-center gap-x-2 text-left text-body font-medium text-ink">
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-muted-foreground transition-transform group-data-[panel-open]:rotate-90 motion-reduce:transition-none"
                  />
                  {title} <span className="text-meta font-normal text-muted-foreground tabular-nums">{projects.length}</span>
                  {waiting > 0 && <span className="text-meta font-normal text-warn"> {count(waiting, "waits", "wait")} for you</span>}
                </CollapsibleTrigger>
              </h3>
              <CollapsibleContent>{rows(projects)}</CollapsibleContent>
            </Collapsible>
          </section>
        );
      })}
    </div>
  );
}
