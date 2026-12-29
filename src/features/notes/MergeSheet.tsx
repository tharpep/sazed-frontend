import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Merge } from "lucide-react";

import { mergeNotes, type MergedNote, type Note } from "@/api/notes";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { noteTitle } from "./links";
import { cleanTitle, MERGE_MAX_CHARS, MERGE_MAX_NOTES, mergeTitle, noteDocument, oldestFirst } from "./document";
import { mergeError } from "./mergeErrors";

export interface MergeRequest {
  notes: Note[];
  topic: string | null;
}

interface Props {
  request: MergeRequest | null;
  onClose: () => void;
  onMerged: (merged: MergedNote, title: string, count: number) => void;
}

export function MergeSheet({ request, onClose, onMerged }: Props) {
  const [order, setOrder] = useState<Note[]>([]);
  const [left, setLeft] = useState<Set<string>>(new Set());
  const [title, setTitle] = useState("");
  const [keep, setKeep] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request) return;
    const sorted = oldestFirst(request.notes);
    setOrder(sorted);
    setLeft(new Set());
    setTitle(mergeTitle(request.topic, sorted));
    setKeep(false);
    setBusy(false);
    setError(null);
  }, [request]);

  const chosen = order.filter((note) => !left.has(note.path));
  const heading = cleanTitle(title);
  const preview = noteDocument(heading, chosen, true);
  const tooLong = preview.length > MERGE_MAX_CHARS;
  const tooMany = chosen.length > MERGE_MAX_NOTES;
  const ready =
    chosen.length >= 2 && heading !== "" && !tooLong && !tooMany && chosen.every((note) => note.version);

  function include(path: string, on: boolean) {
    setLeft((now) => {
      const next = new Set(now);
      if (on) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function shift(index: number, by: number) {
    setOrder((now) => {
      const next = [...now];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  async function merge() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const merged = await mergeNotes(
        chosen.map((note) => note.path),
        chosen.map((note) => note.version ?? ""),
        heading,
        keep
      );
      onMerged(merged, heading, chosen.length);
    } catch (err) {
      setError(mergeError(err));
    } finally {
      setBusy(false);
    }
  }

  const footer = (
    <Button className="min-h-11 desk:min-h-0" disabled={!ready || busy} onClick={merge}>
      <Merge /> Merge into one note
    </Button>
  );

  return (
    <DetailPanel
      open={request !== null}
      title={`Merge ${chosen.length} notes`}
      onClose={onClose}
      footer={footer}
    >
      <label className="flex flex-col gap-1">
        <span className="text-caption text-muted-foreground">Title</span>
        <Input
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          className="min-h-11 desk:min-h-0"
        />
      </label>
      <ul className="flex flex-col divide-y divide-line rounded-[10px] border border-line">
        {order.map((note, i) => (
          <li key={note.path} className="flex min-h-11 items-center gap-2 pl-2.5">
            <Checkbox
              checked={!left.has(note.path)}
              onCheckedChange={(on) => include(note.path, on)}
              aria-label={`Include ${noteTitle(note)}`}
            />
            <span className="text-body min-w-0 flex-1 truncate text-ink">{noteTitle(note)}</span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Move ${noteTitle(note)} up`}
              disabled={i === 0}
              className="min-h-11 min-w-11"
              onClick={() => shift(i, -1)}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Move ${noteTitle(note)} down`}
              disabled={i === order.length - 1}
              className="min-h-11 min-w-11"
              onClick={() => shift(i, 1)}
            >
              <ArrowDown />
            </Button>
          </li>
        ))}
      </ul>
      <span className="text-caption text-muted-foreground">Preview: every word kept, each note under its own heading.</span>
      <pre className="text-meta max-h-64 min-h-40 shrink-0 overflow-auto rounded-[8px] bg-raised p-2.5 whitespace-pre-wrap text-ink-2">
        {preview}
      </pre>
      {tooLong && (
        <p className="text-meta text-destructive">
          Too long to merge: one note holds at most {MERGE_MAX_CHARS.toLocaleString()} characters.
        </p>
      )}
      {tooMany && (
        <p className="text-meta text-destructive">
          Too many to merge at once: {chosen.length} notes, and a merge takes at most {MERGE_MAX_NOTES}. Untick some, or
          pick a few with Select.
        </p>
      )}
      {chosen.length < 2 && <p className="text-meta text-muted-foreground">Pick two or more notes to merge.</p>}
      <label className="flex min-h-11 items-center gap-3">
        <Switch checked={keep} onCheckedChange={setKeep} />
        <span className="text-body text-ink">Keep the original notes</span>
      </label>
      <span className="text-caption text-muted-foreground">
        Off: the originals move to an archive folder, never deleted. The merge is checked to hold every
        word of every note before anything is saved.
      </span>
      {error && <p className="text-meta text-destructive">{error}</p>}
    </DetailPanel>
  );
}
