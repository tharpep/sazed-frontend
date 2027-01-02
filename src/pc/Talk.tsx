import { memo, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Check, Copy, CornerDownLeft, LoaderCircle, Plus } from "lucide-react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import type { Turn } from "./bridge";
import { answering, answerNews } from "./words";

function CopyButton({ text, name, className }: { text: () => string; name: string; className?: string }) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (!label) return;
    const back = setTimeout(() => setLabel(""), 1500);
    return () => clearTimeout(back);
  }, [label]);
  return (
    <Button variant="outline" size="sm" className={className} onClick={() => void navigator.clipboard.writeText(text()).then(() => setLabel("Copied"), () => setLabel("Couldn't copy"))}>
      {label === "Copied" ? <Check /> : <Copy />} {label || name}
    </Button>
  );
}

function Block({ children }: { children?: ReactNode }) {
  const code = useRef<HTMLPreElement>(null);
  return (
    <div className="flex items-start gap-2 rounded-[10px] border border-line bg-surface p-2 pl-3.5">
      <pre ref={code} className="min-w-0 flex-1 self-center font-mono text-meta whitespace-pre-wrap [overflow-wrap:anywhere] select-text">
        {children}
      </pre>
      <CopyButton name="Copy" className="group-data-writing:invisible" text={() => code.current?.textContent?.trimEnd() ?? ""} />
    </div>
  );
}

const PLUGINS = [remarkGfm];
const bare = (address: string) => address.replace(/^(https?:\/\/|mailto:)/i, "").replace(/\/$/, "");
const head: Components["h1"] = ({ children }) => <p className="font-semibold">{children}</p>;
const PARTS: Components = {
  h1: head,
  h2: head,
  h3: head,
  h4: head,
  p: ({ children }) => <p>{children}</p>,
  ul: ({ children }) => <ul className="list-disc space-y-1 pl-5">{children}</ul>,
  ol: ({ children, start }) => (
    <ol start={start} className="list-decimal space-y-1 pl-5">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="space-y-1">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  a: ({ href = "", children }) => (
    <span>
      {children}
      {/^(https?|mailto):/i.test(href) && bare(String(children)) !== bare(href) && ` (${href})`}
    </span>
  ),
  img: ({ alt }) => <span>{alt}</span>,
  pre: Block,
  code: ({ children }) => <code className="rounded-[5px] bg-raised px-1 font-mono text-meta [pre_&]:bg-transparent [pre_&]:px-0">{children}</code>,
  table: ({ children }) => <Table>{children}</Table>,
  thead: ({ children }) => <TableHeader>{children}</TableHeader>,
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  tr: ({ children }) => <TableRow>{children}</TableRow>,
  th: ({ children }) => <TableHead className="whitespace-normal">{children}</TableHead>,
  td: ({ children }) => <TableCell className="align-top whitespace-normal">{children}</TableCell>,
};

const Said = memo(function Said({ text, writing }: { text: string; writing: boolean }) {
  return (
    <div data-writing={writing || undefined} className="group space-y-2.5 text-body [overflow-wrap:anywhere] text-ink">
      <ReactMarkdown remarkPlugins={PLUGINS} components={PARTS}>
        {text}
      </ReactMarkdown>
    </div>
  );
});

interface Props {
  turns: Turn[];
  again: () => void;
  fresh: () => void;
  held: RefObject<boolean>;
}

export function Talk({ turns, again, fresh, held }: Props) {
  const newest = useRef<HTMLDivElement>(null);
  const last = turns[turns.length - 1];
  useEffect(() => {
    held.current = false;
  }, [turns.length, last.asked, held]);
  useEffect(() => {
    if (!held.current) newest.current?.scrollIntoView({ block: "start" });
  }, [turns.length, last.said, last.state, held]);
  return (
    <div className="flex flex-col divide-y divide-line">
      {turns.map((turn, i) => (
        <div key={i} ref={turn === last ? newest : undefined} className="flex flex-col gap-3 p-4">
          <p className="text-meta [overflow-wrap:anywhere] text-muted-foreground">{turn.asked}</p>
          {turn.said && <Said text={turn.said} writing={answering(turn)} />}
          {answering(turn) && !turn.said && (
            <p className="flex items-center gap-2.5 text-body text-ink-2">
              <LoaderCircle aria-hidden="true" className="size-4 text-primary motion-safe:animate-spin" />
              {turn.state === "starting" ? "Starting the local model" : "Thinking"}
            </p>
          )}
          {turn.state === "stopped" && <p className="text-meta text-muted-foreground">You stopped this answer.</p>}
          {turn.state === "cut" && <p className="text-meta text-warn">The answer got too long and ends here.</p>}
          {turn.state === "failed" && (
            <>
              <p className="text-title font-semibold text-ink">{answerNews(turn)}</p>
              <p className="text-body [overflow-wrap:anywhere] text-ink-2 select-text">{turn.why}</p>
            </>
          )}
          {turn === last && (
            <div className="flex flex-wrap gap-2">
              {turn.state === "failed" && (
                <Button size="sm" onClick={again}>
                  Try again <CornerDownLeft aria-hidden="true" className="opacity-70" />
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={fresh}>
                <Plus /> New question
              </Button>
              {turn.said && !answering(turn) && <CopyButton name="Copy answer" text={() => turn.said} />}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
