import { useSettingsStore } from "../store/settingsStore";

function getBase(): string {
  return useSettingsStore.getState().getEffectiveBase();
}

function getKey(): string {
  return useSettingsStore.getState().getEffectiveKey();
}

// Gateway base URL — separate service from Sazed (calendar, tasks, email, etc.)
const GATEWAY_BASE =
  (import.meta.env.VITE_GATEWAY_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost:8001";

export function gatewayUrl(path: string): string {
  return `${GATEWAY_BASE}/${path.replace(/^\//, "")}`;
}

export async function gatewayFetch(path: string, options?: RequestInit): Promise<unknown> {
  const key = getKey();
  const url = gatewayUrl(path);
  const headers: Record<string, string> = {
    ...(typeof options?.headers === "object" && !(options.headers instanceof Headers)
      ? Object.fromEntries(
          Object.entries(options.headers).map(([k, v]) => [k, String(v)])
        )
      : {}),
  };
  const method = options?.method ?? "GET";
  // FormData sets its own multipart Content-Type (with the boundary); overriding it breaks uploads.
  if (method !== "GET" && method !== "HEAD" && !(options?.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (key) {
    headers["X-API-Key"] = key;
  }
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new ApiError(text || `HTTP ${res.status}`, res.status);
  }
  if (res.status === 204) return null;
  const contentType = res.headers.get("Content-Type") ?? "";
  if (contentType.includes("application/json")) {
    return res.json() as Promise<unknown>;
  }
  return res.text();
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export function sazedUrl(path: string): string {
  return path.startsWith("http") ? path : `${getBase()}/${path.replace(/^\//, "")}`;
}

export async function apiFetch(path: string, options?: RequestInit): Promise<unknown> {
  const key = getKey();
  const url = sazedUrl(path);
  const headers: Record<string, string> = {
    ...(typeof options?.headers === "object" && !(options.headers instanceof Headers)
      ? Object.fromEntries(
          Object.entries(options.headers).map(([k, v]) => [k, String(v)])
        )
      : {}),
    // Sazed answers dispatch and profile routes in the pre-035 shape without this.
    "X-Sazed-Shape": "2",
  };
  const method = options?.method ?? "GET";
  if (method !== "GET" && method !== "HEAD") {
    headers["Content-Type"] = "application/json";
  }
  if (key) {
    headers["X-API-Key"] = key;
  }
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    const text = await res.text();
    throw new ApiError(text || `HTTP ${res.status}`, res.status);
  }
  if (res.status === 204) return null;
  const contentType = res.headers.get("Content-Type") ?? "";
  if (contentType.includes("application/json")) {
    return res.json() as Promise<unknown>;
  }
  return res.text();
}
