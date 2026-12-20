import { Fragment, useState, type ReactNode } from "react";
import { Check, Hourglass, LoaderCircle, Undo2 } from "lucide-react";

import { DetailPanel } from "@/components/shell/DetailPanel";
import { ListRow, ListSection, Note, Segmented } from "@/components/system";
import { toneDot } from "@/components/system/tone";
import { Button } from "@/components/ui/button";
import { canMarkFine, groupLines, lineDescription, lineTitle, lineTone } from "@/features/home/digest";
import { ago } from "@/features/home/summary";
import { cn } from "@/lib/utils";

import { LINES, OUTCOMES, asLine, type MockLine, type Outcome } from "./data";
import { SHEET_NOTE, UNDO_WORDS, type UndoWords } from "./words";

export type UndoVariant = "a" | "b" | "h";

const TAP = "h-11 desk:h-7";
const RUN_MS = 700;

interface Said {
  id: string;
  words: UndoWords;
}

function Dot({ line }: { line: MockLine }) {
  const tone = line.undo === "undone" ? "neutral" : lineTone(asLine(line));
  return <span aria-hidden="true" className={cn("size-2 rounded-full", toneDot[tone], line.undo === "undone" && "opacity-40")} />;
}

const canUndo = (line: MockLine) => line.undoable && line.undo === "ready";
const canFine = (line: MockLine) => line.undo !== "undone" && canMarkFine(asLine(line));

function Status({ icon, children, tone }: { icon: ReactNode; children: ReactNode; tone?: "warn" }) {
  return (
    <span role="status" className={cn("flex items-center gap-1 text-meta whitespace-nowrap", tone === "warn" ? "text-warn" : "text-muted")}>
      {icon}
      {children}
    </span>
  );
}

function StateMark({ line }: { line: MockLine }) {
  if (line.undo === "undone") return <Status icon={<Undo2 aria-hidden="true" className="size-3.5" />}>Undone</Status>;
  if (line.undo === "held")
    return (
      <Status tone="warn" icon={<Hourglass aria-hidden="true" className="size-3.5" />}>
        Waiting
      </Status>
    );
  if (line.verdict === "fine") return <Status icon={<Check aria-hidden="true" className="size-3.5" />}>Fine</Status>;
  return null;
}

function FineButton({ line, onFine }: { line: MockLine; onFine: (line: MockLine) => void }) {
  return (
    <Button size="sm" variant="outline" className={cn(TAP, "px-3.5")} aria-label={`Fine: ${lineTitle(asLine(line))}`} onClick={() => onFine(line)}>
      Fine
    </Button>
  );
}

function rowDescription(line: MockLine): string {
  if (line.undo === "undone") return "Back in the inbox";
  if (line.undo === "held") return `${line.who} · undo waits for your OK`;
  return lineDescription(asLine(line));
}

function SaidNote({ said, className }: { said: Said; className?: string }) {
  return (
    <Note tone={said.words.tone} lead={said.words.lead} role={said.words.tone === "neutral" ? "status" : "alert"} className={className}>
      {said.words.body}
    </Note>
  );
}

interface RowProps {
  line: MockLine;
  said: Said | null;
  open: boolean;
  onUndo: (line: MockLine) => void;
  onFine: (line: MockLine) => void;
  onToggle: (line: MockLine) => void;
}

function RowA({ line, onUndo, onFine }: RowProps) {
  const name = lineTitle(asLine(line));
  const running = line.undo === "running";
  const buttons = (canUndo(line) || running || canFine(line)) && (
    <span className="flex items-center gap-1.5">
      {(canUndo(line) || running) && (
        <Button size="sm" variant="outline" className={cn(TAP, "px-3")} aria-label={`Undo: ${name}`} disabled={running} onClick={() => onUndo(line)}>
          {running ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : null}
          Undo
        </Button>
      )}
      {canFine(line) && <FineButton line={line} onFine={onFine} />}
    </span>
  );
  return (
    <ListRow
      leading={<Dot line={line} />}
      title={<span className={cn(line.undo === "undone" && "text-ink-2 line-through decoration-line")}>{name}</span>}
      description={rowDescription(line)}
      meta={ago(line.at)}
      wrap
      action={buttons || <StateMark line={line} />}
    />
  );
}

function RowB({ line, said, open, onUndo, onFine, onToggle }: RowProps) {
  const name = lineTitle(asLine(line));
  const running = line.undo === "running";
  return (
    <>
      <ListRow
        leading={<Dot line={line} />}
        title={name}
        description={rowDescription(line)}
        meta={ago(line.at)}
      wrap
        expanded={line.undoable ? open : undefined}
        onClick={line.undoable ? () => onToggle(line) : undefined}
        action={canFine(line) ? <FineButton line={line} onFine={onFine} /> : <StateMark line={line} />}
      />
      {open && line.undoable && (
        <div className="flex flex-col gap-2.5 bg-bg px-3 pt-1 pb-3 pl-11 text-meta text-ink-2">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
            <dt className="text-muted">{line.undo === "undone" ? "Now at" : "Was"}</dt>
            <dd className="font-mono text-caption [overflow-wrap:anywhere] text-ink">{line.from}</dd>
            {line.undo !== "undone" && (
              <>
                <dt className="text-muted">Now at</dt>
                <dd className="font-mono text-caption [overflow-wrap:anywhere] text-ink">{line.to}</dd>
              </>
            )}
          </dl>
          {said && <SaidNote said={said} />}
          {(canUndo(line) || running) && (
            <Button variant="outline" className="h-11 w-full" disabled={running} onClick={() => onUndo(line)}>
              {running ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : <Undo2 aria-hidden="true" />}
              Put it back in the inbox
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function RowH({ line, said, onUndo, onFine }: RowProps) {
  const name = lineTitle(asLine(line));
  const running = line.undo === "running";
  const showUndo = canUndo(line) || running;
  const buttons = (showUndo || canFine(line)) && (
    <span className="flex items-center gap-1">
      {showUndo && (
        <Button
          size="sm"
          variant="ghost"
          className={cn(TAP, "px-2.5 text-ink-2")}
          aria-label={`Undo: ${name}`}
          disabled={running}
          onClick={() => onUndo(line)}
        >
          {running ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" /> : <Undo2 aria-hidden="true" />}
          Undo
        </Button>
      )}
      {canFine(line) && <FineButton line={line} onFine={onFine} />}
    </span>
  );
  return (
    <>
      <ListRow
        leading={<Dot line={line} />}
        title={<span className={cn(line.undo === "undone" && "text-ink-2")}>{name}</span>}
        description={rowDescription(line)}
        meta={ago(line.at)}
      wrap
        action={buttons || <StateMark line={line} />}
      />
      {said && (
        <div className="bg-bg px-3 py-2">
          <SaidNote said={said} />
        </div>
      )}
    </>
  );
}

const ROWS = { a: RowA, b: RowB, h: RowH };

function startOutcome(): Outcome {
  const asked = new URLSearchParams(window.location.search).get("outcome");
  return OUTCOMES.find((o) => o.value === asked)?.value ?? "ok";
}

export function UndoMock({ variant }: { variant: UndoVariant }) {
  const [lines, setLines] = useState<MockLine[]>(LINES);
  const [outcome, setOutcome] = useState<Outcome>(startOutcome);
  const [said, setSaid] = useState<Said | null>(null);
  const [openId, setOpenId] = useState<string | null>(variant === "b" ? LINES[0].id : null);
  const [sheetOpen, setSheetOpen] = useState(true);

  const patch = (id: string, change: Partial<MockLine>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...change } : l)));
  const undo = (line: MockLine) => {
    const words = UNDO_WORDS[outcome];
    setSaid(null);
    patch(line.id, { undo: "running" });
    window.setTimeout(() => {
      patch(line.id, words.next === "undone" ? { undo: "undone", outcome: "undone" } : { undo: words.next });
      setSaid({ id: line.id, words });
    }, RUN_MS);
  };
  const fine = (line: MockLine) => {
    setSaid(null);
    patch(line.id, { verdict: "fine" });
  };
  const toggle = (line: MockLine) => setOpenId((id) => (id === line.id ? null : line.id));

  const unreviewed = lines.filter(canFine).length;
  const groups = groupLines(lines.map(asLine));
  const byId = new Map(lines.map((l) => [l.id, l]));
  const sections: [string, MockLine[]][] = [
    ["Failed", groups.failed.map((l) => byId.get(l.id)!)],
    ["Asked", groups.asked.map((l) => byId.get(l.id)!)],
    ["Done on its own", groups.did.map((l) => byId.get(l.id)!)],
  ];
  const Row = ROWS[variant];
  const sheetNote = variant === "a" && said;

  return (
    <div className="flex h-full flex-col gap-4 overflow-auto bg-bg px-4 pt-3 pb-6 text-ink">
      <div className="flex flex-col gap-1.5">
        <span className="text-caption text-muted">Mock control: what the next Undo gets back</span>
        <div className="-mx-4 overflow-x-auto px-4">
          <Segmented label="Next undo answers" value={outcome} onChange={setOutcome} options={OUTCOMES} className="w-max" />
        </div>
      </div>

      <ListSection title="Phone Home, brief">
        <ListRow
          leading={<span aria-hidden="true" className={cn("size-2 rounded-full", toneDot.ok)} />}
          title={`${unreviewed} done on its own`}
          description="Filed Thor bench numbers under Thor Pro"
          meta="To review"
          onClick={() => setSheetOpen(true)}
        />
      </ListSection>

      <DetailPanel open={sheetOpen} title="Sazed on its own" description={SHEET_NOTE} onClose={() => setSheetOpen(false)}>
        {sheetNote && <SaidNote said={said} />}
        {sections.map(
          ([title, rows]) =>
            rows.length > 0 && (
              <ListSection key={title} title={title}>
                {rows.map((line) => (
                  <Fragment key={line.id}>
                    <Row
                      line={line}
                      said={variant !== "a" && said?.id === line.id ? said : null}
                      open={openId === line.id}
                      onUndo={undo}
                      onFine={fine}
                      onToggle={toggle}
                    />
                  </Fragment>
                ))}
              </ListSection>
            )
        )}
      </DetailPanel>
    </div>
  );
}
