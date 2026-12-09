import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, GitPullRequest, Mail, RotateCw, Search, Wrench, X } from "lucide-react";

import {
  approveApproval,
  denyApproval,
  listPendingApprovals,
  type Approved,
} from "@/api/approvals";
import { COMMAND_POLL_MS } from "@/api/command";
import { errorText } from "@/api/homelab";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Facts, ListRow, ListSection, Note, SectionHead } from "@/components/system";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";
import { cn } from "@/lib/utils";

import {
  actorLabel,
  argEntries,
  expiresIn,
  heldAgo,
  heldRows,
  isAlreadyHandled,
  releasedLine,
  type HeldApproval,
} from "./held";

type Verdict = "approve" | "deny";

const NOTE_SHOWN_MS = 10_000;

const TOOL_ICON: Record<string, ReactNode> = {
  send_email: <Mail />,
  restart_container: <RotateCw />,
  add_pr_comment: <GitPullRequest />,
  research: <Search />,
};

function useHeldActions() {
  const [rows, setRows] = useState<HeldApproval[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState<Record<string, Verdict>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string | null>(null);
  const inflight = useRef(new Set<string>());
  const decided = useRef(new Set<string>());

  const load = useCallback(() => {
    listPendingApprovals().then(
      (all) => {
        setRows(heldRows(all).filter((r) => !decided.current.has(r.id)));
        setLoadFailed(false);
      },
      () => setLoadFailed(true)
    );
  }, []);
  useVisiblePoll(load, COMMAND_POLL_MS);

  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), NOTE_SHOWN_MS);
    return () => clearTimeout(id);
  }, [note]);

  const drop = useCallback(
    (row: HeldApproval, text: string) => {
      decided.current.add(row.id);
      setRows((rs) => rs && rs.filter((r) => r.id !== row.id));
      setNote(`${row.title} · ${text}`);
      load();
    },
    [load]
  );

  const decide = useCallback(
    async (row: HeldApproval, verdict: Verdict): Promise<boolean> => {
      if (inflight.current.has(row.id)) return false;
      inflight.current.add(row.id);
      setBusy((b) => ({ ...b, [row.id]: verdict }));
      setFailed(({ [row.id]: _cleared, ...rest }) => rest);
      try {
        if (verdict === "approve") {
          const result: Approved = await approveApproval(row.id);
          drop(row, releasedLine(result.released));
        } else {
          await denyApproval(row.id);
          drop(row, "Denied. Nothing ran.");
        }
        return true;
      } catch (err) {
        if (isAlreadyHandled(err)) {
          drop(row, "Already handled.");
          return true;
        }
        setFailed((f) => ({ ...f, [row.id]: `Couldn't ${verdict} that. ${errorText(err)}` }));
        return false;
      } finally {
        inflight.current.delete(row.id);
        setBusy(({ [row.id]: _done, ...rest }) => rest);
      }
    },
    [drop]
  );

  return { rows, loadFailed, busy, failed, note, decide };
}

function ToolIcon({ tool, className }: { tool: string; className?: string }) {
  return <span className={cn("text-muted [&_svg]:size-4", className)}>{TOOL_ICON[tool] ?? <Wrench />}</span>;
}

function whoWhen(row: HeldApproval): string {
  return `${actorLabel(row.actor)} · ${heldAgo(row)}`;
}

function ArgsBlock({ args }: { args: unknown }) {
  return (
    <dl className="flex max-h-64 flex-col gap-1.5 overflow-auto rounded-md border border-line bg-raised px-3 py-2 font-mono text-caption">
      {argEntries(args).map(([name, text]) => (
        <div key={name} className="flex flex-col">
          <dt className="text-muted">{name}</dt>
          <dd className="whitespace-pre-wrap [overflow-wrap:anywhere] text-ink">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

function Decide({
  busy,
  onApprove,
  onDeny,
  size = "default",
  stretch,
  label,
}: {
  busy: Verdict | undefined;
  onApprove: () => void;
  onDeny: () => void;
  size?: "default" | "sm";
  stretch?: boolean;
  label?: string;
}) {
  const tap = stretch && "h-11";
  return (
    <span className={cn("flex gap-2", stretch && "w-full [&>*]:flex-1")}>
      <Button
        variant="outline"
        size={size}
        disabled={busy !== undefined}
        onClick={onDeny}
        className={cn(tap)}
        aria-label={label && `Deny ${label}`}
      >
        {busy === "deny" ? "Denying…" : "Deny"}
      </Button>
      <Button
        size={size}
        disabled={busy !== undefined}
        onClick={onApprove}
        className={cn(tap)}
        aria-label={label && `Approve ${label}`}
      >
        {busy === "approve" ? "Approving…" : "Approve"}
      </Button>
    </span>
  );
}

function DecideIcons({
  row,
  busy,
  onDecide,
}: {
  row: HeldApproval;
  busy: Verdict | undefined;
  onDecide: (verdict: Verdict) => void;
}) {
  return (
    <span className="flex gap-1">
      <Button
        variant="outline"
        size="icon"
        className="size-11"
        aria-label={`Deny ${row.title}`}
        disabled={busy !== undefined}
        onClick={() => onDecide("deny")}
      >
        <X />
      </Button>
      <Button
        size="icon"
        className="size-11"
        aria-label={`Approve ${row.title}`}
        disabled={busy !== undefined}
        onClick={() => onDecide("approve")}
      >
        <Check />
      </Button>
    </span>
  );
}

function Failure({ text }: { text: string | undefined }) {
  return text ? (
    <p role="alert" className="text-meta text-err">
      {text}
    </p>
  ) : null;
}

type Held = ReturnType<typeof useHeldActions>;

function FocusCard({ row, position, total, held }: { row: HeldApproval; position: number; total: number; held: Held }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
      <span className="flex items-center gap-2 text-caption text-muted">
        <ToolIcon tool={row.tool} />
        <span className="font-mono">
          {position} of {total}
        </span>
        <span>held · {whoWhen(row)}</span>
      </span>
      <h2 className="text-title font-medium [overflow-wrap:anywhere] text-ink">{row.title}</h2>
      {row.reason && <p className="text-body [overflow-wrap:anywhere] text-ink-2">{row.reason}</p>}
      <Collapsible className="flex flex-col gap-2">
        <CollapsibleTrigger className="group flex min-h-11 items-center gap-1 text-meta text-primary">
          Exactly what runs
          <ChevronDown className="size-4 transition-transform group-data-[panel-open]:rotate-180" aria-hidden="true" />
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-2">
          <p className="text-meta text-ink-2">
            Tool <span className="font-mono">{row.tool}</span>
          </p>
          <ArgsBlock args={row.args} />
        </CollapsibleContent>
      </Collapsible>
      <Failure text={held.failed[row.id]} />
      <Decide
        stretch
        busy={held.busy[row.id]}
        onApprove={() => void held.decide(row, "approve")}
        onDeny={() => void held.decide(row, "deny")}
      />
    </section>
  );
}

function CompactRows({ rows, held }: { rows: HeldApproval[]; held: Held }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <ListSection>
      {rows.map((row) => (
        <div key={row.id} className="flex flex-col">
          <ListRow
            leading={<ToolIcon tool={row.tool} />}
            title={row.title}
            description={whoWhen(row)}
            detail={<Failure text={held.failed[row.id]} />}
            expanded={expanded === row.id}
            onClick={() => setExpanded(expanded === row.id ? null : row.id)}
            action={<DecideIcons row={row} busy={held.busy[row.id]} onDecide={(v) => void held.decide(row, v)} />}
          />
          {expanded === row.id && (
            <div className="flex flex-col gap-2 px-3 pb-3 pl-11">
              {row.reason && <p className="text-meta text-ink-2">{row.reason}</p>}
              <p className="text-meta text-ink-2">
                Tool <span className="font-mono">{row.tool}</span>
              </p>
              <ArgsBlock args={row.args} />
            </div>
          )}
        </div>
      ))}
    </ListSection>
  );
}

function DesktopRows({ rows, held, onOpen }: { rows: HeldApproval[]; held: Held; onOpen: (row: HeldApproval) => void }) {
  return (
    <ListSection>
      {rows.map((row) => (
        <ListRow
          key={row.id}
          wrap
          leading={<ToolIcon tool={row.tool} />}
          title={row.title}
          description={row.reason}
          detail={
            <span className="flex flex-col gap-1">
              <span className="text-caption text-muted">{whoWhen(row)}</span>
              <Failure text={held.failed[row.id]} />
            </span>
          }
          action={
            <Decide
              size="sm"
              label={row.title}
              busy={held.busy[row.id]}
              onApprove={() => void held.decide(row, "approve")}
              onDeny={() => void held.decide(row, "deny")}
            />
          }
          onClick={() => onOpen(row)}
        />
      ))}
    </ListSection>
  );
}

function HeldPanel({
  shown,
  held,
  onClose,
}: {
  shown: { row: HeldApproval; open: boolean } | null;
  held: Held;
  onClose: () => void;
}) {
  const row = shown?.row;
  const expires = row ? expiresIn(row.expires_at) : "";
  const decide = (verdict: Verdict) => {
    if (row) void held.decide(row, verdict).then((gone) => gone && onClose());
  };
  return (
    <DetailPanel
      open={shown?.open ?? false}
      title={row?.title ?? ""}
      description={row?.reason}
      onClose={onClose}
      footer={row && <Decide stretch busy={held.busy[row.id]} onApprove={() => decide("approve")} onDeny={() => decide("deny")} />}
    >
      {row && (
        <div className="flex flex-col gap-4">
          <Facts
            rows={[
              ["Wanted by", actorLabel(row.actor)],
              ["Held", heldAgo(row)],
              ...(expires ? ([["Expires", expires]] as [string, string][]) : []),
              ["Tool", <span key="tool" className="font-mono">{row.tool}</span>],
            ]}
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-meta text-muted">Exactly what runs</span>
            <ArgsBlock args={row.args} />
          </div>
          <Failure text={held.failed[row.id]} />
        </div>
      )}
    </DetailPanel>
  );
}

/** Held actions waiting on Pryce, with Approve and Deny. Draws nothing when none are held. */
export function HeldActions({ layout }: { layout: "phone" | "desktop" }) {
  const held = useHeldActions();
  const [shown, setShown] = useState<{ row: HeldApproval; open: boolean } | null>(null);
  const { rows, note } = held;

  if (rows === null) {
    return held.loadFailed ? (
      <Note tone="warn" lead="Couldn't load held actions.">
        Trying again.
      </Note>
    ) : (
      <p className="text-meta text-muted">Loading held actions…</p>
    );
  }
  if (rows.length === 0 && !note) return null;

  const [first, ...rest] = rows;
  return (
    <div className="flex flex-col gap-3">
      {note && (
        <Note role="status" className="[overflow-wrap:anywhere]">
          {note}
        </Note>
      )}
      {layout === "phone" ? (
        <>
          {first && <FocusCard key={first.id} row={first} position={1} total={rows.length} held={held} />}
          {rest.length > 0 && <CompactRows rows={rest} held={held} />}
        </>
      ) : (
        rows.length > 0 && (
          <>
            <SectionHead title="Held for you" count={rows.length} />
            <DesktopRows rows={rows} held={held} onOpen={(row) => setShown({ row, open: true })} />
            <HeldPanel shown={shown} held={held} onClose={() => setShown((s) => s && { ...s, open: false })} />
          </>
        )
      )}
    </div>
  );
}
