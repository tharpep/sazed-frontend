import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Check, ChevronDown, GitPullRequest, Mail, RotateCw, Search, Wrench, X } from "lucide-react";

import { approveApproval, denyApproval, listPendingApprovals } from "@/api/approvals";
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
  addNotice,
  argsView,
  canApprove,
  conflictKind,
  expiresIn,
  heldAgo,
  heldRows,
  movedIds,
  releaseOutcome,
  removeNotice,
  failureChangedId,
  shiftedByFailure,
  toolName,
  whoWhen,
  type HeldApproval,
  type Notice,
} from "./held";

type Verdict = "approve" | "deny";

const NOTE_SHOWN_MS = 10_000;
const SETTLE_MS = 450;
const REFUSED_NOTE = "Didn't run.";

const TOOL_ICON: Record<string, ReactNode> = {
  send_email: <Mail />,
  restart_container: <RotateCw />,
  add_pr_comment: <GitPullRequest />,
  research: <Search />,
};

function useSettling(ids: string[], failed: Record<string, string>): ReadonlySet<string> {
  const previous = useRef<string[]>([]);
  const previousFailed = useRef(failed);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [settling, setSettling] = useState<ReadonlySet<string>>(new Set());
  const settle = (moved: string[]) => {
    if (moved.length === 0) return;
    setSettling((s) => new Set([...s, ...moved]));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSettling(new Set()), SETTLE_MS);
  };
  const key = ids.join(",");
  useLayoutEffect(() => {
    const moved = movedIds(previous.current, ids);
    previous.current = ids;
    settle(moved);
  }, [key]);
  useLayoutEffect(() => {
    const changed = failureChangedId(ids, previousFailed.current, failed);
    const shifted = shiftedByFailure(ids, previousFailed.current, failed);
    previousFailed.current = failed;
    settle(changed === null ? [] : [changed, ...shifted]);
  }, [failed]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return settling;
}

function useSettleWhen(key: string): boolean {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [settling, setSettling] = useState(false);
  useLayoutEffect(() => {
    setSettling(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSettling(false), SETTLE_MS);
  }, [key]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return settling;
}

function useHeldActions(rootRef: RefObject<HTMLElement | null>, noteRef: RefObject<HTMLElement | null>) {
  const [rows, setRows] = useState<HeldApproval[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState<Record<string, Verdict>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [notices, setNotices] = useState<Notice[]>([]);
  const noticeId = useRef(0);
  const inflight = useRef(new Set<string>());
  const decided = useRef(new Set<string>());
  const requested = useRef(0);
  const applied = useRef(0);
  const rowsNow = useRef<HeldApproval[] | null>(null);
  const focusIndex = useRef<number | null>(null);
  const settling = useSettling(rows?.map((r) => r.id) ?? [], failed);
  const noticeSettling = useSettleWhen(
    [rows?.map((r) => r.id).join(","), JSON.stringify(failed), notices.map((n) => n.id).join(",")].join("|")
  );

  const commit = useCallback((next: HeldApproval[]) => {
    rowsNow.current = next;
    setRows(next);
  }, []);

  const load = useCallback(() => {
    const seq = ++requested.current;
    listPendingApprovals().then(
      (all) => {
        if (seq < applied.current) return;
        applied.current = seq;
        commit(heldRows(all).filter((r) => !decided.current.has(r.id)));
        setLoadFailed(false);
      },
      () => {
        if (seq >= applied.current) setLoadFailed(true);
      }
    );
  }, [commit]);
  useVisiblePoll(load, COMMAND_POLL_MS);

  const calmId = notices.find((n) => !n.warn)?.id;
  useEffect(() => {
    if (calmId === undefined) return;
    const timeout = setTimeout(() => setNotices((ns) => removeNotice(ns, calmId)), NOTE_SHOWN_MS);
    return () => clearTimeout(timeout);
  }, [calmId]);

  useEffect(() => {
    const index = focusIndex.current;
    if (index === null || rows === null) return;
    focusIndex.current = null;
    const held = rootRef.current?.querySelectorAll<HTMLElement>("[data-held-id]") ?? [];
    const next = held[Math.min(index, held.length - 1)]?.querySelector<HTMLElement>("button:not(:disabled)");
    (next ?? noteRef.current)?.focus({ preventScroll: true });
  }, [rows, rootRef, noteRef]);

  const announce = useCallback((row: HeldApproval, text: string, warn = false) => {
    setNotices((ns) => addNotice(ns, { id: ++noticeId.current, text: `${row.title} · ${text}`, warn }));
  }, []);

  const drop = useCallback(
    (row: HeldApproval, text: string, warn = false) => {
      const current = rowsNow.current ?? [];
      const index = current.findIndex((r) => r.id === row.id);
      const focused = document.activeElement;
      const rowEl = rootRef.current?.querySelector(`[data-held-id="${CSS.escape(row.id)}"]`);
      if (index >= 0 && (!focused || focused === document.body || rowEl?.contains(focused))) focusIndex.current = index;
      decided.current.add(row.id);
      commit(current.filter((r) => r.id !== row.id));
      announce(row, text, warn);
      load();
    },
    [commit, announce, load, rootRef]
  );

  const decide = useCallback(
    async (row: HeldApproval, verdict: Verdict): Promise<void> => {
      if (inflight.current.has(row.id) || (verdict === "approve" && !canApprove(row))) return;
      inflight.current.add(row.id);
      setBusy((b) => ({ ...b, [row.id]: verdict }));
      setFailed(({ [row.id]: _cleared, ...rest }) => rest);
      try {
        if (verdict === "approve") {
          const outcome = releaseOutcome((await approveApproval(row.id)).released);
          drop(row, outcome.text, outcome.problem);
        } else {
          await denyApproval(row.id);
          drop(row, "Denied. Nothing ran.");
        }
      } catch (err) {
        const conflict = conflictKind(err);
        if (conflict === "handled") {
          drop(row, "Already handled.");
        } else if (conflict === "reopened") {
          const text = errorText(err);
          setFailed((f) => ({ ...f, [row.id]: text }));
          announce(row, REFUSED_NOTE);
          load();
        } else {
          setFailed((f) => ({ ...f, [row.id]: `Couldn't ${verdict} that. ${errorText(err)}` }));
        }
      } finally {
        inflight.current.delete(row.id);
        setBusy(({ [row.id]: _done, ...rest }) => rest);
      }
    },
    [drop, announce, load]
  );

  const dismiss = useCallback((id: number) => setNotices((ns) => removeNotice(ns, id)), []);
  return { rows, loadFailed, busy, failed, notices, settling, noticeSettling, decide, dismiss };
}

type Held = ReturnType<typeof useHeldActions>;

function ToolIcon({ tool, className }: { tool: string | null | undefined; className?: string }) {
  return <span className={cn("text-muted-foreground [&_svg]:size-4", className)}>{TOOL_ICON[tool ?? ""] ?? <Wrench />}</span>;
}

function ArgsBlock({ args }: { args: unknown }) {
  const view = argsView(args);
  if (view.kind === "note") {
    return <p className="rounded-md border border-dashed border-line px-3 py-2 text-meta text-muted-foreground">{view.text}</p>;
  }
  if (view.kind === "raw") {
    return (
      <pre className="max-h-40 overflow-auto rounded-md border border-line bg-raised px-3 py-2 font-mono text-caption whitespace-pre-wrap [overflow-wrap:anywhere] text-ink">
        {view.text}
      </pre>
    );
  }
  return (
    <dl className="flex flex-col gap-1.5 rounded-md border border-line bg-raised px-3 py-2 font-mono text-caption">
      {view.entries.map(([name, text]) => (
        <div key={name} className="flex flex-col">
          <dt className="text-muted-foreground">{name}</dt>
          <dd className="max-h-32 overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] text-ink">{text}</dd>
        </div>
      ))}
    </dl>
  );
}

function decideProps(held: Held, row: HeldApproval, settles = true) {
  return {
    label: row.title,
    busy: held.busy[row.id],
    settling: settles && held.settling.has(row.id),
    approvable: canApprove(row),
    onDecide: (verdict: Verdict) => void held.decide(row, verdict),
  };
}

function Decide({
  label,
  busy,
  settling,
  approvable,
  onDecide,
  size = "default",
  stretch,
  icons,
  locked,
}: {
  label: string;
  busy: Verdict | undefined;
  settling: boolean;
  approvable: boolean;
  onDecide: (verdict: Verdict) => void;
  size?: "default" | "sm";
  stretch?: boolean;
  icons?: boolean;
  locked?: boolean;
}) {
  const sizing = icons ? "size-11" : stretch ? "h-11" : undefined;
  const denyName = `${busy === "deny" ? "Denying" : "Deny"} ${label}`;
  const approveName = `${busy === "approve" ? "Approving" : "Approve"} ${label}${approvable ? "" : " (unknown tool)"}`;
  return (
    <span className={cn("flex gap-2", stretch && "w-full [&>*]:flex-1", icons && "gap-1", settling && "pointer-events-none")}>
      <Button
        variant="outline"
        size={icons ? "icon" : size}
        disabled={busy !== undefined || locked}
        onClick={() => onDecide("deny")}
        className={sizing}
        aria-label={denyName}
      >
        {icons ? <X /> : busy === "deny" ? "Denying…" : "Deny"}
      </Button>
      <Button
        size={icons ? "icon" : size}
        disabled={busy !== undefined || !approvable || locked}
        onClick={() => onDecide("approve")}
        className={sizing}
        aria-label={approveName}
      >
        {icons ? <Check /> : busy === "approve" ? "Approving…" : "Approve"}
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

function ToolLine({ row }: { row: HeldApproval }) {
  return (
    <p className="text-meta text-ink-2">
      Tool <span className="font-mono">{toolName(row)}</span>
    </p>
  );
}

function FocusCard({ row, position, total, held }: { row: HeldApproval; position: number; total: number; held: Held }) {
  return (
    <section
      data-held-id={row.id}
      aria-label={`Held action: ${row.title}`}
      className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4"
    >
      <span className="flex items-center gap-2 text-caption text-muted-foreground">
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
          <ToolLine row={row} />
          <ArgsBlock args={row.args} />
        </CollapsibleContent>
      </Collapsible>
      <Failure text={held.failed[row.id]} />
      <Decide stretch {...decideProps(held, row)} />
    </section>
  );
}

function CompactRows({ rows, held }: { rows: HeldApproval[]; held: Held }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <ListSection>
      {rows.map((row) => (
        <div key={row.id} data-held-id={row.id} className="flex flex-col">
          <ListRow
            leading={<ToolIcon tool={row.tool} />}
            title={row.title}
            description={whoWhen(row)}
            detail={<Failure text={held.failed[row.id]} />}
            expanded={expanded === row.id}
            onClick={() => setExpanded(expanded === row.id ? null : row.id)}
            action={<Decide icons {...decideProps(held, row)} />}
          />
          {expanded === row.id && (
            <div className="flex flex-col gap-2 px-3 pb-3 pl-11">
              {row.reason && <p className="text-meta text-ink-2">{row.reason}</p>}
              <ToolLine row={row} />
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
        <div key={row.id} data-held-id={row.id}>
          <ListRow
            wrap
            leading={<ToolIcon tool={row.tool} />}
            title={row.title}
            description={row.reason}
            detail={
              <span className="flex flex-col gap-1">
                <span className="text-caption text-muted-foreground">{whoWhen(row)}</span>
                <Failure text={held.failed[row.id]} />
              </span>
            }
            action={<Decide size="sm" {...decideProps(held, row)} />}
            onClick={() => onOpen(row)}
          />
        </div>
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
  return (
    <DetailPanel
      open={shown?.open ?? false}
      title={row?.title ?? ""}
      description={row?.reason}
      onClose={onClose}
      footer={row && <Decide stretch locked={!shown?.open} {...decideProps(held, row, false)} />}
    >
      {row && (
        <div className="flex flex-col gap-4">
          <Facts
            rows={[
              ["Wanted by", actorLabel(row.actor)],
              ["Held", heldAgo(row)],
              ...(expires ? ([["Expires", expires]] as [string, string][]) : []),
              ["Tool", <span key="tool" className="font-mono">{toolName(row)}</span>],
            ]}
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-meta text-muted-foreground">Exactly what runs</span>
            <ArgsBlock args={row.args} />
          </div>
          <Failure text={held.failed[row.id]} />
        </div>
      )}
    </DetailPanel>
  );
}

/** Held actions waiting on Pryce, with Approve and Deny. Draws nothing when none are held. */
export function HeldActions({
  layout,
  onCount,
}: {
  layout: "phone" | "desktop";
  onCount?: (count: number | null) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const held = useHeldActions(rootRef, noteRef);
  const [shown, setShown] = useState<{ row: HeldApproval; open: boolean } | null>(null);
  const { rows, notices } = held;
  const count = rows?.length ?? null;

  useEffect(() => {
    onCount?.(count);
    return () => onCount?.(null);
  }, [count, onCount]);

  useLayoutEffect(() => {
    if (shown?.open && rows && !rows.some((r) => r.id === shown.row.id)) setShown({ ...shown, open: false });
  }, [rows, shown]);

  const [first, ...rest] = rows ?? [];
  let list: ReactNode = null;
  if (rows === null) {
    list = held.loadFailed ? (
      <Note tone="warn" lead="Couldn't load held actions.">
        Trying again.
      </Note>
    ) : (
      <p className="text-meta text-muted-foreground">Loading held actions…</p>
    );
  } else if (layout === "phone") {
    list = first && (
      <>
        <FocusCard key={first.id} row={first} position={1} total={rows.length} held={held} />
        {rest.length > 0 && <CompactRows rows={rest} held={held} />}
      </>
    );
  } else if (rows.length > 0) {
    list = (
      <>
        <SectionHead title="Held for you" count={rows.length} />
        <DesktopRows rows={rows} held={held} onOpen={(row) => setShown({ row, open: true })} />
      </>
    );
  }

  return (
    <>
      <div ref={rootRef} className="flex flex-col gap-3 empty:hidden">
        {list}
      </div>
      <div ref={noteRef} role="status" tabIndex={-1} className="flex flex-col gap-3 outline-none empty:absolute empty:size-0">
        {notices.map((n) => (
          <Note key={n.id} tone={n.warn ? "warn" : "neutral"} className="[overflow-wrap:anywhere]">
            {n.text}
            {n.warn && (
              <Button
                variant="ghost"
                size="sm"
                className={cn("ml-2 h-11 px-2 desk:h-7", held.noticeSettling && "pointer-events-none")}
                onClick={() => held.dismiss(n.id)}
              >
                Dismiss
              </Button>
            )}
          </Note>
        ))}
      </div>
      {layout === "desktop" && (
        <HeldPanel shown={shown} held={held} onClose={() => setShown((s) => s && { ...s, open: false })} />
      )}
    </>
  );
}
