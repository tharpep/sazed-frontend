import { listNotes, type NotesQuery, type NotesResult } from "@/api/notes";

export const MEANING_DELAY_MS = 400;

export interface SearchStep {
  result: NotesResult;
  meaning: boolean;
}

interface SearchOptions {
  meaningKnown: boolean;
  wanted: () => boolean;
}

/** Gives the matches by words at once, then again with those close in meaning once typing has paused. */
export async function* searchNotes(
  query: NotesQuery,
  { meaningKnown, wanted }: SearchOptions
): AsyncGenerator<SearchStep> {
  const canMean = Boolean(query.q) && !query.folders?.includes("claude");
  if (canMean && meaningKnown) {
    yield { result: await listNotes({ ...query, meaning: true }), meaning: true };
    return;
  }
  yield { result: await listNotes(query), meaning: false };
  if (!canMean) return;
  await new Promise((resolve) => setTimeout(resolve, MEANING_DELAY_MS));
  if (!wanted()) return;
  const result = await listNotes({ ...query, meaning: true }).catch(() => null);
  if (result) yield { result, meaning: true };
}
