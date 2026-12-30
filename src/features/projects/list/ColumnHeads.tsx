import { cn } from "@/lib/utils";

import { COLUMNS_CLASS } from "./columns";
import { Glyph, type Mark } from "./Glyph";

const HEADS: { label: string; mark: Mark; line?: string }[] = [
  { label: "Landed", mark: "done", line: "bg-ok/45" },
  { label: "Half done", mark: "moving", line: "bg-line" },
  { label: "Next", mark: "next" },
];

export function ColumnHeads() {
  return (
    <div aria-hidden="true" className={cn("mt-1 hidden pb-2.5 @min-[44rem]:grid", COLUMNS_CLASS)}>
      <div />
      {HEADS.map(({ label, mark, line }) => (
        <div key={label} className="flex min-w-0 items-center gap-2.5 text-body font-semibold whitespace-nowrap text-ink">
          <Glyph mark={mark} large />
          {label}
          {line && <i className={cn("-mr-[22px] h-1 flex-1 rounded-full", line)} />}
        </div>
      ))}
    </div>
  );
}
