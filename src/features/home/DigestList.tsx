import { Check } from "lucide-react";

import type { DigestLine } from "@/api/record";
import { ListRow, ListSection, Note } from "@/components/system";
import { toneDot, type Tone } from "@/components/system/tone";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { canMarkFine, groupLines, lineDescription, lineTitle, lineTone } from "./digest";
import { ago } from "./summary";
import type { FineNote } from "./useDigest";

const TAP = "h-11 desk:h-7";

function Dot({ tone }: { tone: Tone }) {
  return <span aria-hidden="true" className={cn("size-2 rounded-full", toneDot[tone])} />;
}

export function DigestList({ lines, note, onFine }: { lines: DigestLine[]; note: FineNote | null; onFine: (line: DigestLine) => void }) {
  const groups = groupLines(lines);
  const sections: [string, DigestLine[]][] = [
    ["Failed", groups.failed],
    ["Asked", groups.asked],
    ["Done on its own", groups.did],
  ];
  return (
    <>
      {note === "failed" && (
        <Note tone="warn" lead="Couldn't mark that as fine." role="alert">
          Sazed didn't answer. The line is unmarked again.
        </Note>
      )}
      {note === "running" && (
        <Note tone="warn" lead="Sazed is still running it." role="alert">
          Mark it once the run finishes. The list is reloaded.
        </Note>
      )}
      {note === "gone" && (
        <Note tone="warn" lead="That line is gone." role="alert">
          It was removed from the record. The list is reloaded.
        </Note>
      )}
      {sections.map(
        ([title, rows]) =>
          rows.length > 0 && (
            <ListSection key={title} title={title}>
              {rows.map((line) => {
                const lineName = lineTitle(line);
                return (
                  <ListRow
                    key={line.id}
                    leading={<Dot tone={lineTone(line)} />}
                    title={lineName}
                    description={lineDescription(line)}
                    meta={ago(line.at)}
                    action={
                      canMarkFine(line) ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className={cn(TAP, "px-3.5")}
                          aria-label={`Fine: ${lineName}`}
                          onClick={() => onFine(line)}
                        >
                          Fine
                        </Button>
                      ) : line.verdict === "fine" ? (
                        <span role="status" className="flex items-center gap-1 text-meta text-muted-foreground">
                          <Check aria-hidden="true" className="size-3.5" />
                          Fine
                        </span>
                      ) : undefined
                    }
                  />
                );
              })}
            </ListSection>
          )
      )}
    </>
  );
}
