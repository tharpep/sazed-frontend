import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
import { errorText } from "@/api/homelab";
import { openSession } from "@/features/chat/openSession";
import { RunHistory } from "./RunHistory";
import { TIMEZONES, describeCron, shortWhen } from "./format";

interface Props {
  target: string | null; // null = closed, "new" = create, otherwise automation id
  onClose: () => void;
  onChanged: () => void;
}

const FOOTER_BUTTON = "h-11 min-w-24 px-4 sm:h-8";
const BLANK = { name: "", cron: "0 8 * * *", timezone: "America/New_York", prompt: "", notify: true, journal: false, skip: false, enabled: true };
const field = "w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink outline-none placeholder:text-muted-foreground focus-visible:border-primary";

export function AutomationSheet({ target, onClose, onChanged }: Props) {
  // The last target opened, kept after close so the title and footer hold during the exit.
  const [last, setLast] = useState(target);
  const shownTarget = target ?? last;
  const isNew = shownTarget === "new";
  const [detail, setDetail] = useState<AutomationDetail | null>(null);
  const [form, setForm] = useState(BLANK);
  const [preview, setPreview] = useState<{ upcoming?: string[]; error?: string }>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The automation on screen now; a response or action started for another must not land here.
  const shown = useRef(target);

  const load = useCallback(async () => {
    if (!target || target === "new") return;
    const d = await getAutomation(target);
    if (shown.current !== target) return;
    setDetail(d);
    return d;
  }, [target]);

  // A different automation (or the create form) starts from a blank form, so nothing of the last
  // one can be saved over this one before its own detail arrives. On close the last content stays
  // for the panel's exit animation.
  useEffect(() => {
    shown.current = target;
    if (!target) return;
    setLast(target);
    setMessage(null);
    setDetail(null);
    setConfirmDelete(false);
    setForm(BLANK);
    if (target === "new") return;
    load().then((d) => {
      if (!d) return;
      setForm({
        name: d.name,
        cron: d.trigger.cron,
        timezone: d.trigger.timezone,
        prompt: d.action.type === "sazed_prompt" ? d.action.prompt : "",
        notify: !!d.outputs.pushover,
        journal: !!d.outputs.journal,
        skip: d.outputs.skip_if_nothing,
        enabled: d.enabled,
      });
    }).catch((err) => shown.current === target && setMessage({ text: errorText(err), error: true }));
  }, [target, load]);

  // While a run is in flight, poll so its result appears without a manual refresh.
  useEffect(() => {
    if (!detail?.runs.some((r) => r.status === "running")) return;
    const id = setTimeout(() => load()?.then(() => onChanged()), 3000);
    return () => clearTimeout(id);
  }, [detail, load, onChanged]);

  // Live schedule check: validates the cron and shows the next run times.
  useEffect(() => {
    if (!target) return;
    const id = setTimeout(() => {
      previewSchedule(form.cron, form.timezone)
        .then((p) => setPreview({ upcoming: p.upcoming }))
        .catch((err) => setPreview({ error: errorText(err) }));
    }, 400);
    return () => clearTimeout(id);
  }, [form.cron, form.timezone, target]);

  // Gateway calls and worker jobs are edited through the API; the sheet keeps them as they are.
  const isGateway = !!detail && detail.action.type !== "sazed_prompt";
  const loaded = isNew || detail?.id === shownTarget;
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

  async function act(label: string, fn: () => Promise<unknown>, close = false) {
    const pressedOn = target;
    setBusy(true);
    setMessage(null);
    try {
      await fn();
      onChanged();
      if (shown.current !== pressedOn) return;
      if (close) onClose();
      else {
        setMessage({ text: label, error: false });
        await load();
      }
    } catch (err) {
      if (shown.current === pressedOn) setMessage({ text: errorText(err), error: true });
    } finally {
      setBusy(false);
    }
  }

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const footer = shownTarget && (
    <>
      <Button className={FOOTER_BUTTON} disabled={!canSave}
        onClick={() => isNew ? act("Created", () => createAutomation(input()), true) : act("Saved", () => updateAutomation(shownTarget, input()))}>
        {isNew ? "Create" : "Save"}
      </Button>
      {!isNew && (
        <>
          <Button variant="outline" className={FOOTER_BUTTON} disabled={busy || !loaded} onClick={() => act("Run started", () => runAutomation(shownTarget))}>Run now</Button>
          <Button variant="destructive" className={FOOTER_BUTTON} disabled={busy || !loaded} onClick={() => setConfirmDelete(true)}>Delete</Button>
        </>
      )}
    </>
  );

  return (
    <DetailPanel
      open={target !== null}
      title={isNew ? "New automation" : form.name || "Automation"}
      onClose={onClose}
      footer={footer}
    >
      <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm text-ink">
            Name
            <input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Morning brief" className={field} />
          </label>

          {isGateway && detail?.action.type === "gateway_call" ? (
            <p className="text-sm text-muted-foreground">
              Calls the gateway directly: <code className="text-ink">{detail.action.method} {detail.action.path}</code>
            </p>
          ) : isGateway && detail?.action.type === "agent" ? (
            <p className="text-sm text-muted-foreground">
              {detail.action.name === "scout"
                ? `Built-in scout: researches ideas for your stack, checks your repos for ones that already exist, gets a second opinion, and files at most ${detail.action.params?.max_ideas ?? 3} new ones in the Backlog.`
                : detail.action.name === "map"
                  ? "Built-in map check: snapshots the Homelab architecture map, compares traffic and structure with last week, and reports drift."
                  : "Built-in triage: ranks open Backlog ideas, shortlists the top two, and marks month-old untouched ideas stale."}
            </p>
          ) : isGateway && detail?.action.type === "job" ? (
            <div className="flex flex-col gap-1 text-sm">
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
              <p className="whitespace-pre-wrap text-ink">{detail.action.input}</p>
            </div>
          ) : (
            <label className="flex flex-col gap-1 text-sm text-ink">
              What Sazed should do each time
              <Textarea value={form.prompt} onChange={(e) => set("prompt", e.target.value)} rows={4}
                placeholder="Check my calendar, tasks due today and unread email. Give me a two-sentence brief, most urgent thing first."
                className="min-h-24 resize-none" />
            </label>
          )}

          <div className="flex flex-col gap-1 text-sm text-ink">
            Schedule
            <div className="flex gap-2">
              <input value={form.cron} onChange={(e) => set("cron", e.target.value)} aria-label="Cron expression" className={cn(field, "font-mono")} />
              <select value={form.timezone} onChange={(e) => set("timezone", e.target.value)} aria-label="Timezone" className={cn(field, "w-auto")}>
                {[...new Set([form.timezone, ...TIMEZONES])].map((tz) => <option key={tz} value={tz}>{tz.replace("America/", "")}</option>)}
              </select>
            </div>
            <p className={cn("text-xs", preview.error ? "text-destructive" : "text-muted-foreground")}>
              {preview.error ?? `${describeCron(form.cron)} · next: ${(preview.upcoming ?? []).slice(0, 3).map((t) => shortWhen(t, form.timezone)).join(", ")}`}
            </p>
            <p className="text-xs text-muted-foreground">Cron: minute hour day month weekday, e.g. 0 8 * * 1-5 = weekdays at 8:00.</p>
          </div>

          <div className="flex flex-col gap-2.5 text-sm text-ink">
            {([["enabled", "On"], ["notify", "Send to Pushover"], ["journal", "Save to journal"], ["skip", "Stay quiet when there's nothing to report"]] as const).map(([k, label]) => (
              <label key={k} className="flex min-h-11 items-center justify-between gap-3 sm:min-h-0">
                {label}
                <Switch aria-label={label} checked={form[k]} onCheckedChange={(v) => set(k, v)} />
              </label>
            ))}
          </div>

          {message && <p role="status" className={cn("text-sm", message.error ? "text-destructive" : "text-muted-foreground")}>{message.text}</p>}

          {detail && (
            <section className="flex flex-col gap-1" aria-label="Run history">
              <h3 className="text-sm font-medium text-ink">Runs</h3>
              <RunHistory runs={detail.runs} timezone={detail.trigger.timezone} onOpenSession={openSession} />
            </section>
          )}
      </div>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{form.name}”?</DialogTitle>
            <DialogDescription>Its run history is deleted too. This can't be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => { setConfirmDelete(false); act("Deleted", () => deleteAutomation(target!), true); }}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DetailPanel>
  );
}
