import { Fragment, useState, type ReactNode } from "react";

import type { LiveProject } from "@/api/live";
import { EmptyState, ListRow, ListSection, SectionHead } from "@/components/system";
import { WORD_CLASS } from "@/features/merging/MergeBody";
import { warningWords, type Tone } from "@/features/merging/words";

import { titleOf, type Wait } from "./model";

const GROUP_SHOWN = 5;
const REASONS_SHOWN = 2;

interface Reason {
  code: string;
  tone: Tone;
  text: string;
}

interface Line {
  wait: Wait;
  project: string;
  reasons: Reason[];
}

function reasonsOf(codes: string[]): Reason[] {
  if (codes.includes("not_live")) return [{ code: "not_live", tone: "err", text: "Merged, but it did not go live" }];
  return codes.map((code) => ({
    code,
    tone: code === "failing" ? "err" : code === "undo" ? "quiet" : "warn",
    text: warningWords(code),
  }));
}

function closerWords({ project, reasons }: Line): ReactNode {
  const more = reasons.length - REASONS_SHOWN;
  return (
    <>
      {project}
      {reasons.slice(0, REASONS_SHOWN).map(({ code, tone, text }, i) => (
        <Fragment key={code}>
          {(project || i > 0) && " · "}
          <span className={WORD_CLASS[tone]}>{text}</span>
        </Fragment>
      ))}
      {more > 0 && <span className={WORD_CLASS.warn}>{` +${more}`}</span>}
    </>
  );
}

const readyWords = ({ project, wait }: Line) => [project, wait.need.by_hand && "you deploy it"].filter(Boolean).join(" · ");

interface GroupProps {
  title: string;
  about?: string;
  lines: Line[];
  words: (line: Line) => ReactNode;
  selected: string | null;
  onOpen: (wait: Wait) => void;
}

function Group({ title, about, lines, words, selected, onOpen }: GroupProps) {
  const [all, setAll] = useState(false);
  if (!lines.length) return null;
  const hidden = all ? 0 : lines.length - GROUP_SHOWN;
  const folds = hidden > 1;
  return (
    <section className="flex flex-col gap-1.5">
      <div>
        <SectionHead title={title} count={lines.length} />
        {about && <p className="px-0.5 text-meta text-muted-foreground">{about}</p>}
      </div>
      <ListSection>
        {(folds ? lines.slice(0, GROUP_SHOWN) : lines).map((line) => (
          <ListRow
            key={line.wait.key}
            flush
            wrap
            title={<span className="font-normal">{line.wait.name}</span>}
            description={words(line)}
            current={selected === line.wait.key}
            onClick={() => onOpen(line.wait)}
          />
        ))}
        {folds && (
          <div className="flex flex-col phone:*:min-h-11 phone:*:content-center">
            <ListRow
              flush
              title={<span className="font-normal text-ink-2">{hidden} more</span>}
              description={[...new Set(lines.slice(GROUP_SHOWN).map((line) => line.project))].filter(Boolean).join(", ")}
              onClick={() => setAll(true)}
            />
          </div>
        )}
      </ListSection>
    </section>
  );
}

interface MergeListProps {
  waits: Wait[];
  projects: LiveProject[];
  selected: string | null;
  onOpen: (wait: Wait) => void;
}

export function MergeList({ waits, projects, selected, onOpen }: MergeListProps) {
  if (!waits.length) return <EmptyState title="Nothing left to merge">A change shows here once it is ready for you.</EmptyState>;
  const lines = waits.map((wait) => ({
    wait,
    project: wait.need.project ? titleOf(projects, wait.need.project) : "",
    reasons: reasonsOf(wait.need.look ?? []),
  }));
  const failed = ({ reasons }: Line) => Number(reasons[0]?.tone === "err");
  const closer = lines.filter(({ reasons }) => reasons.length > 0).sort((a, b) => failed(b) - failed(a));
  const ready = lines.filter(({ reasons }) => !reasons.length);
  const goesLive = ready.every(({ wait }) => wait.need.by_hand === false);
  const about = goesLive ? "Reviewed and checked. Live by itself once merged." : "Reviewed and checked.";
  const group = { selected, onOpen };
  return (
    <>
      <Group title="Look closer" lines={closer} words={closerWords} {...group} />
      <Group title="Ready" about={about} lines={ready} words={readyWords} {...group} />
    </>
  );
}
