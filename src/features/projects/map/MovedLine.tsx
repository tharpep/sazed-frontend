import { ChevronRight } from "lucide-react";

import type { ProjectMap } from "@/api/projectMap";
import { Button } from "@/components/ui/button";

import { Dot } from "./Dot";
import { anyMarked, movedTotal, sinceWords } from "./moved";

const QUIET_CLASS = "min-w-0 truncate text-meta text-muted-foreground";

export function MovedLine({ data, onOpen }: { data: ProjectMap; onOpen: () => void }) {
  if (!data.moved) return <span className={QUIET_CLASS}>Your first look. What moves next gets a dot.</span>;
  const total = movedTotal(data);
  if (!total) return <span className={QUIET_CLASS}>Nothing moved since {sinceWords(data.moved)}</span>;
  return (
    <Button
      variant="ghost"
      onClick={onOpen}
      className="h-11 gap-1.5 px-1.5 text-meta font-medium text-ink desk:h-7 @max-[720px]:-ml-1.5"
    >
      {anyMarked(data) && <Dot />}
      {total} since {sinceWords(data.moved)}
      <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
    </Button>
  );
}
