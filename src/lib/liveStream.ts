import { streamActivity, type ActivityEvent } from "@/api/activity";

export type News =
  | { kind: "ready" }
  | { kind: "sessions"; ids: string[] }
  | { kind: "step"; job: string }
  | { kind: "activity"; event: ActivityEvent };

type Hear = (news: News) => void;

const FIRST_RETRY_MS = 1000;
const MAX_RETRY_MS = 15_000;
const STEADY_MS = 10_000;
const SILENT_MS = 50_000;

const listeners = new Set<Hear>();
let connection: AbortController | null = null;
let retry: ReturnType<typeof setTimeout> | undefined;
let delay = FIRST_RETRY_MS;
let connected = false;

function tell(news: News) {
  for (const hear of [...listeners]) hear(news);
}

function open() {
  if (connection || retry !== undefined || listeners.size === 0 || document.hidden) return;
  const ctrl = new AbortController();
  connection = ctrl;
  let readyAt = Infinity;
  let silent: ReturnType<typeof setTimeout>;
  const alive = () => {
    clearTimeout(silent);
    silent = setTimeout(() => ctrl.abort(), SILENT_MS);
  };
  alive();
  ctrl.signal.addEventListener("abort", () => clearTimeout(silent));
  const send = (news: News) => {
    if (connection === ctrl) tell(news);
  };
  streamActivity(
    undefined,
    {
      onReady: () => {
        if (connection !== ctrl) return;
        readyAt = Date.now();
        connected = true;
        tell({ kind: "ready" });
      },
      onEvent: (event) => send({ kind: "activity", event }),
      onStep: (step) => send({ kind: "step", job: step.job }),
      onSessions: (ids) => send({ kind: "sessions", ids }),
      onBytes: () => connection === ctrl && alive(),
    },
    ctrl.signal,
  )
    .catch(() => undefined)
    .then(() => {
      clearTimeout(silent);
      if (connection !== ctrl) return;
      if (Date.now() - readyAt >= STEADY_MS) delay = FIRST_RETRY_MS;
      connection = null;
      connected = false;
      retry = setTimeout(() => {
        retry = undefined;
        open();
      }, delay);
      delay = Math.min(delay * 2, MAX_RETRY_MS);
    });
}

function close() {
  connection?.abort();
  connection = null;
  connected = false;
  clearTimeout(retry);
  retry = undefined;
  delay = FIRST_RETRY_MS;
}

const onVisibility = () => (document.hidden ? close() : open());

export function listen(hear: Hear): () => void {
  if (listeners.size === 0) document.addEventListener("visibilitychange", onVisibility);
  listeners.add(hear);
  open();
  return () => {
    if (!listeners.delete(hear) || listeners.size > 0) return;
    document.removeEventListener("visibilitychange", onVisibility);
    close();
  };
}

export const isConnected = () => connected;
