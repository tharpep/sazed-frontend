export type Surface = "console" | "display";

export const DEVICE_KEY = "sazed-device-id";

let unsaved: string | null = null;

function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function browserId(): string {
  try {
    const stored = localStorage.getItem(DEVICE_KEY);
    if (stored) return stored;
    const id = newId();
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    unsaved ??= newId();
    return unsaved;
  }
}

export function deviceFor(surface: Surface): string {
  return `${surface}:${browserId()}`;
}
