import { ApiError } from "@/api/client";
import { errorText } from "@/api/homelab";

const CHANGED = "A note changed since the page loaded. Reload and try again.";

function gone(err: unknown): boolean {
  return err instanceof ApiError && err.status === 403 && errorText(err).startsWith("no note at");
}

export function mergeError(err: unknown): string {
  if ((err instanceof ApiError && err.status === 409) || gone(err)) return CHANGED;
  return errorText(err);
}

export function undoError(err: unknown): string {
  const text = errorText(err);
  if (err instanceof ApiError && err.status === 409 && text.includes("is taken now")) {
    return `Can't undo: ${text.replace(/ is taken now$/, "")} holds a new note now. The originals are kept in the archive.`;
  }
  if ((err instanceof ApiError && err.status === 409) || gone(err)) {
    return "Can't undo here: the merged note was filed or edited since. The originals are kept in the archive.";
  }
  return `Couldn't undo: ${text}`;
}
