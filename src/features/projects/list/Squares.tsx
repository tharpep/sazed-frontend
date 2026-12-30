import type { Project } from "@/api/projects";
import { cn } from "@/lib/utils";

import { stepSquares, type SquareLook } from "./model";

const LOOK_CLASS: Record<SquareLook, string> = {
  done: "border-transparent bg-ok/70",
  yours: "border-transparent bg-warn",
  moving: "border-transparent bg-primary",
  open: "border-muted-foreground",
};

export function Squares({ project }: { project: Project }) {
  const squares = stepSquares(project);
  if (!squares.length) return null;
  const done = squares.filter((s) => s.look === "done").length;
  return (
    <span
      role="img"
      aria-label={`${done} of ${squares.length} steps done`}
      className="flex max-w-[150px] shrink-0 flex-wrap justify-end gap-[3px] @min-[44rem]:max-w-full @min-[44rem]:justify-start"
    >
      {squares.map((s) => (
        <i key={s.id} data-look={s.look} className={cn("size-[7px] rounded-[2px] border", LOOK_CLASS[s.look])} />
      ))}
    </span>
  );
}
