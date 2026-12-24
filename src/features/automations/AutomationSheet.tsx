import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Note, Segmented } from "@/components/system";
import { DetailPanel } from "@/components/shell/DetailPanel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  createAutomation,
  deleteAutomation,
  getAutomation,
  previewSchedule,
  runAutomation,
  updateAutomation,
  type AutomationDetail,
  type AutomationInput,
} from "@/api/automations";
import { ApiError } from "@/api/client";
import { errorText } from "@/api/homelab";
import { openSession } from "@/features/chat/openSession";
import { BLANK, hasEdits, toForm, type AutomationForm } from "./form";
import { RunHistory } from "./RunHistory";
import { TIMEZONES, describeCron, nextParts } from "./format";

interface Props {
  target: string | null;
  onClose: () => void;
  onKeep: (target: string) => void;
  onChanged: () => void;
}

const FOOTER_BUTTON = "h-11 min-w-24 px-4 desk:h-8";
const CONTROL_HEIGHT = "h-11 desk:h-8";
const OUTPUTS = [
  ["notify", "Send to Pushover"],
  ["journal", "Save to journal"],
  ["skip", "Stay quiet when there's nothing to report"],
] as const;
type Tab = "runs" | "settings";
type Leaving = "close" | { session: string };
type Message = { text: string; error: boolean; fromPoll?: boolean };
const POLL_MS = 3000;

export function AutomationSheet({ target: wanted, onClose, onKeep, onChanged }: Props) {
  const [target, setTarget] = useState(wanted);
  const [form, setForm] = useState(BLANK);
  const [saved, setSaved] = useState(BLANK);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const unsaved = hasEdits(form, saved);
  if (leaving && !unsaved) setLeaving(null);
  const held = target !== null && target !== wanted && unsaved;
  if (target !== wanted && !held) setTarget(wanted);
  const [last, setLast] = useState(target);
  const shownTarget = target ?? last;
  const isNew = shownTarget === "new";
  const [detail, setDetail] = useState<AutomationDetail | null>(null);
  const [preview, setPreview] = useState<{ upcoming?: string[]; error?: string }>({});
  const [busy, setBusy] = useState<"run" | "change" | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tab, setTab] = useState<Tab>("runs");
  const [loadError, setLoadError] = useState<string | null>(null);
  const visit = useRef(0);
  const asked = useRef(wanted);

  useEffect(() => {
    asked.current = wanted;
  }, [wanted]);

  const load = useCallback(async () => {
    if (!target || target === "new") return;
    const mine = visit.current;
    const d = await getAutomation(target);
    if (visit.current !== mine) return;
    setDetail(d);
    return d;
  }, [target]);

  useEffect(() => {
    if (!target) return;
    setLast(target);
    setMessage(null);
    setDetail(null);
    setConfirmDelete(false);
    setForm(BLANK);
    setSaved(BLANK);
    setLeaving(null);
    setTab("runs");
    setLoadError(null);
    if (target !== "new") loadForm();
    return () => {
      visit.current += 1;
    };
  }, [target, load]);

  function loadForm() {
    const mine = visit.current;
    setLoadError(null);
    load()
      .then((d) => {
        if (!d) return;
        setForm(toForm(d));
        setSaved(toForm(d));
      })
      .catch((err) => visit.current === mine && setLoadError(errorText(err)));
  }

  useEffect(() => {
    if (!target || !detail?.runs.some((r) => r.status === "running")) return;
    const mine = visit.current;
    let stopped = false;
    let id = setTimeout(poll, POLL_MS);
    async function poll() {
      try {
        await load();
        if (visit.current === mine) setMessage((m) => (m?.fromPoll ? null : m));
        onChanged();
      } catch (err) {
        if (stopped) return;
        setMessage({ text: errorText(err), error: true, fromPoll: true });
        if (!(err instanceof ApiError && err.status === 404)) id = setTimeout(poll, POLL_MS);
      }
    }
    return () => {
      stopped = true;
      clearTimeout(id);
    };
  }, [target, detail, load, onChanged]);

  useEffect(() => {
    if (!target) return;
    let stale = false;
    const id = setTimeout(() => {
      previewSchedule(form.cron, form.timezone)
        .then((p) => !stale && setPreview({ upcoming: p.upcoming }))
        .catch((err) => !stale && setPreview({ error: errorText(err) }));
    }, 400);
    return () => {
      stale = true;
      clearTimeout(id);
    };
  }, [form.cron, form.timezone, target]);

  const isGateway = !!detail && detail.action.type !== "sazed_prompt";
  const loaded = isNew || detail?.id === shownTarget;
  const coming = (iso: string) => {
    const next = nextParts(iso, form.timezone);
    return `${next.day} ${next.time}`;
  };
  const canSave = loaded && form.name.trim() && (isGateway || form.prompt.trim()) && !preview.error && !busy;

  function input(): AutomationInput {
    return {
      name: form.name.trim(),
      enabled: form.enabled,
      trigger: { type: "cron", cron: form.cron.trim(), timezone: form.timezone },
      action: isGateway && detail ? detail.action : { type: "sazed_prompt", prompt: form.prompt.trim() },
      outputs: {
        pushover: form.notify ? detail?.outputs.pushover ?? {} : null,
        journal: form.journal ? detail?.outputs.journal ?? {} : null,
        skip_if_nothing: form.skip,
      },
    };
  }

  async function act(kind: "run" | "change", label: string, fn: () => Promise<unknown>, close = false) {
    const pressedOn = target;
    const mine = visit.current;
    const sent = form;
    setBusy(kind);
    setMessage(null);
    try {
      await fn();
      onChanged();
      if (visit.current !== mine) return;
      if (close) {
        setForm(sent);
        setSaved(sent);
        if (asked.current === pressedOn) onClose();
      } else {
        setMessage({ text: label, error: false });
        await load();
      }
    } catch (err) {
      if (visit.current === mine) setMessage({ text: errorText(err), error: true });
    } finally {
      setBusy(null);
    }
  }

  function save(id: string) {
    const mine = visit.current;
    const sent = form;
    act("change", "Saved", async () => {
      await updateAutomation(id, input());
      if (visit.current === mine) setSaved(sent);
    });
  }

  function requestClose() {
    if (unsaved) setLeaving("close");
    else onClose();
  }

  function requestSession(session: string) {
    if (unsaved) setLeaving({ session });
    else openSession(session);
  }

  function keepEditing() {
    setLeaving(null);
    if (held) onKeep(target);
  }

  function discard() {
    setLeaving(null);
    setForm(saved);
    if (held) return;
    if (leaving === "close") onClose();
    else if (leaving) openSession(leaving.session);
  }

  const set = <K extends keyof AutomationForm>(k: K, v: AutomationForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  const zones = [...new Set([form.timezone, ...TIMEZONES])].map((tz) => ({
    value: tz,
    label: tz.replace("America/", "").replace(/_/g, " "),
  }));
  const current = !isNew && loaded ? detail : null;
  const view: Tab = isNew ? "settings" : tab;
  const dirty = !!current && unsaved;
  const approvalWaiting = current?.runs[0]?.status === "needs_approval";
  const next = current?.enabled && current.next_run_at ? nextParts(current.next_run_at, current.trigger.timezone) : null;
  const summary = current
    ? `${describeCron(current.trigger.cron)} · ${
        next ? `next ${next.day === "Today" || next.day === "Tomorrow" ? next.day.toLowerCase() : next.day} ${next.time}` : current.enabled ? "not scheduled" : "paused"
      }`
    : undefined;

  const footer = shownTarget && (isNew || current) && (
    <>
      {message && (
        <p role="status" className={cn("w-full text-meta [overflow-wrap:anywhere]", message.error ? "text-err" : "text-ink-2")}>
          {message.text}
        </p>
      )}
      {(view === "settings" || dirty) && (
        <Button className={FOOTER_BUTTON} disabled={!canSave}
          onClick={() => isNew ? act("change", "Created", () => createAutomation(input()), true) : save(shownTarget)}>
          {isNew ? "Create" : "Save"}
        </Button>
      )}
      {!isNew && (
        <Button
          variant={view === "runs" && !dirty && !approvalWaiting ? "default" : "outline"}
          className={cn(FOOTER_BUTTON, view === "runs" && !dirty && "flex-1 desk:flex-none")}
          disabled={!!busy || !loaded}
          onClick={() => act("run", "Run started", () => runAutomation(shownTarget))}
        >
          Run now
        </Button>
      )}
      {!isNew && view === "settings" && (
        <Button variant="ghost" className={cn(FOOTER_BUTTON, "ml-auto text-err hover:text-err")} disabled={!!busy || !loaded} onClick={() => setConfirmDelete(true)}>
          Delete
        </Button>
      )}
    </>
  );

  return (
    <DetailPanel
      open={target !== null}
      title={isNew ? "New automation" : <span className="line-clamp-3">{form.name || "Automation"}</span>}
      description={summary}
      onClose={requestClose}
      footer={footer}
    >
      {!isNew && !current && (
        loadError ? (
          <Note tone="err" role="alert" lead="Couldn't load this automation.">
            <span className="[overflow-wrap:anywhere]">{loadError}</span>
            <Button variant="outline" className="mt-2 flex h-11 desk:h-7" onClick={loadForm}>Try again</Button>
          </Note>
        ) : (
          <p role="status" className="shrink-0 text-meta text-muted-foreground phone:min-h-[64vh]">Loading…</p>
        )
      )}

      {current && (
        <Segmented<Tab>
          label="Show"
          options={[{ value: "runs", label: "Runs" }, { value: "settings", label: "Settings" }]}
          value={tab}
          onChange={setTab}
          className="grid shrink-0 grid-cols-2"
        />
      )}

      {current && view === "runs" && (
        <RunHistory key={current.id} runs={current.runs} timezone={current.trigger.timezone} onOpenSession={requestSession} />
      )}

      {(isNew || current) && view === "settings" && (
        <div className="flex shrink-0 flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-body text-ink">
            Name
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Morning brief" className={CONTROL_HEIGHT} />
          </label>

          {isGateway && detail?.action.type === "gateway_call" ? (
            <p className="text-body text-muted-foreground">
              Calls the gateway directly: <code className="font-mono text-meta text-ink [overflow-wrap:anywhere]">{detail.action.method} {detail.action.path}</code>
            </p>
          ) : isGateway && detail?.action.type === "agent" ? (
            <p className="text-body text-muted-foreground">
              {detail.action.name === "scout"
                ? `Built-in scout: researches ideas for your stack, checks your repos for ones that already exist, gets a second opinion, and files at most ${detail.action.params?.max_ideas ?? 3} new ones in the Backlog.`
                : detail.action.name === "map"
                  ? "Built-in map check: snapshots the Homelab architecture map, compares traffic and structure with last week, and reports drift."
                  : "Built-in triage: ranks open Backlog ideas, shortlists the top two, and marks month-old untouched ideas stale."}
            </p>
          ) : isGateway && detail?.action.type === "job" ? (
            <div className="flex flex-col gap-1 text-body">
              <p className="text-muted-foreground">
                Runs a worker job:{" "}
                <span className="text-ink">
                  {detail.action.kind === "code_task"
                    ? `code task on ${detail.action.repo} (${detail.action.mode === "change" ? "PR, needs your approval" : "review"})`
                    : detail.action.kind === "research"
                      ? `${detail.action.depth ?? "quick"} research${detail.action.save_to_kb ? ", saved to KB" : ""}`
                      : "second opinion"}
                </span>
              </p>
              <p className="whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{detail.action.input}</p>
            </div>
          ) : (
            <label className="flex flex-col gap-1.5 text-body text-ink">
              What Sazed should do each time
              <Textarea value={form.prompt} onChange={(e) => set("prompt", e.target.value)} rows={4}
                placeholder="Check my calendar, tasks due today and unread email. Give me a two-sentence brief, most urgent thing first."
                className="min-h-24 resize-none" />
            </label>
          )}

          <div className="flex flex-col gap-1.5 text-body text-ink">
            Schedule
            <div className="flex gap-2">
              <Input value={form.cron} onChange={(e) => set("cron", e.target.value)} aria-label="Cron expression"
                aria-invalid={!!preview.error} className={cn(CONTROL_HEIGHT, "flex-1 font-mono")} />
              <Select items={zones} value={form.timezone} onValueChange={(v) => v && set("timezone", v)}>
                <SelectTrigger aria-label="Timezone" className="w-36 shrink-0 data-[size=default]:h-11 desk:data-[size=default]:h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} className="w-auto">
                  {zones.map((z) => (
                    <SelectItem key={z.value} value={z.value} className="min-h-11 desk:min-h-0">
                      {z.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {preview.error ? (
              <p className="text-meta text-err">{preview.error}</p>
            ) : (
              <>
                <p className="text-meta text-ink">{describeCron(form.cron)}</p>
                {!!preview.upcoming?.length && (
                  <p className="text-meta text-ink-2">Next: {preview.upcoming.slice(0, 3).map(coming).join(" · ")}</p>
                )}
              </>
            )}
            <p className="text-caption text-muted-foreground">Cron: minute hour day month weekday, e.g. 0 8 * * 1-5 = weekdays at 8:00.</p>
          </div>

          <div className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface text-body text-ink">
            <label className="flex min-h-11 items-center justify-between gap-3 px-3 py-2">
              <span className="flex flex-col">
                On
                <span className="text-caption text-muted-foreground">Turn off to pause the schedule</span>
              </span>
              <Switch aria-label="On" checked={form.enabled} onCheckedChange={(v) => set("enabled", v)} />
            </label>
            {OUTPUTS.map(([k, label]) => (
              <label key={k} className="flex min-h-11 items-center justify-between gap-3 px-3 py-2">
                {label}
                <Switch aria-label={label} checked={form[k]} onCheckedChange={(v) => set(k, v)} />
              </label>
            ))}
          </div>
        </div>
      )}

      <Dialog open={(leaving !== null && unsaved) || held} onOpenChange={(open) => !open && keepEditing()}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Discard unsaved changes?</DialogTitle>
            <DialogDescription>Your edits haven't been saved.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className={FOOTER_BUTTON} onClick={keepEditing}>Keep editing</Button>
            <Button variant="outline" className={cn(FOOTER_BUTTON, "border-err text-err hover:text-err")} disabled={busy === "change"} onClick={discard}>Discard</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Delete “{form.name}”?</DialogTitle>
            <DialogDescription>Its run history is deleted too. This can't be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className={FOOTER_BUTTON} onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="outline" className={cn(FOOTER_BUTTON, "border-err text-err hover:text-err")} onClick={() => { setConfirmDelete(false); act("change", "Deleted", () => deleteAutomation(target!), true); }}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DetailPanel>
  );
}
