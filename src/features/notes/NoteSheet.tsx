import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import {
  deleteNote,
  markNote,
  moveNote,
  readNote,
  saveNote,
  type FullNote,
  type MarkedNote,
  type MovedNote,
  type Note,
  type Topic,
} from "@/api/notes";
import { errorText } from "@/api/homelab";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { openList } from "@/features/lists/store";
import { localDay } from "@/features/home/swaps";
import { BringBack } from "@/features/returns/BringBack";

import { asList, listTitle } from "./lists";
import { MoveDialog } from "./MoveDialog";
import { LinkPage } from "./LinkPage";
import { linksKey, linksLeft, shownLink } from "./links";
import { isLinkOnly } from "./preview";
import { ImageTextFold } from "./ImageTextFold";
import { canFix, canSave, imageTextToAdd, isDirty, noteFacts, saveError, withImageText } from "./noteEdit";
import { NoteShareMenu } from "./NoteShareMenu";
import { NoteText } from "./NoteText";
import { filedText, quickTopics } from "./topics";

interface Props {
  note: Note | null;
  onClose: () => void;
  onChanged: () => void;
  onKeep: (note: Note) => void;
  topics: Topic[];
  onMoved: (note: Note) => void;
  /** The wall's copy of this note, which hears first when Sazed has read its link. */
  latest?: Note;
}

type Leave = "cancel" | "close" | "switch";

const FOOTER_BUTTON = "h-11 px-3 sm:h-8";

export function NoteSheet({ note: requested, onClose, onChanged, onKeep, topics, onMoved, latest }: Props) {
  const [note, setNote] = useState<Note | null>(requested);
  const path = note?.path ?? null;
  const [full, setFull] = useState<FullNote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fixing, setFixing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<Leave | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moving, setMoving] = useState(false);
  const [backProblem, setBackProblem] = useState<string | null>(null);
  const version = useRef("");

  useEffect(() => {
    setFull(null);
    setError(null);
    setFixing(false);
    setDraft("");
    setBusy(false);
    setLeaving(null);
    setConfirmDelete(false);
    setMoving(false);
    setBackProblem(null);
    if (!path) return;
    let cancelled = false;
    readNote(path).then(
      (f) => {
        if (cancelled) return;
        version.current = f.version;
        setFull(f);
      },
      (err) => !cancelled && setError(errorText(err))
    );
    return () => {
      cancelled = true;
    };
  }, [path]);

  async function bringBackOn(on: string | null) {
    if (!full || !path || busy) return;
    setBusy(true);
    setBackProblem(null);
    try {
      applyMark(path, await markNote(path, { back_on: on ?? "" }));
      onChanged();
    } catch {
      setBackProblem("That didn't save. Try it again.");
    } finally {
      setBusy(false);
    }
  }

  const inUse = fixing || busy || moving || confirmDelete;
  const latestLinks = latest?.path === path ? linksKey(latest?.links) : null;
  const loadedPath = full?.path ?? null;
  const behind = latestLinks !== null && full !== null && latestLinks !== linksKey(full.links);

  useEffect(() => {
    if (behind && loadedPath !== null) refreshLinks(loadedPath);
  }, [behind, latestLinks, loadedPath]);

  function refreshLinks(target: string) {
    readNote(target).then(
      (f) => setFull((now) => (now?.path === target && now.text === f.text ? { ...now, links: f.links } : now)),
      () => undefined
    );
  }

  useEffect(() => {
    if (inUse || !latest || path !== requested?.path || latest.path === path) return;
    onMoved(latest);
  }, [latest, inUse, path, requested, onMoved]);

  const dirty = fixing && full !== null && isDirty(full.text, draft);

  useEffect(() => {
    if ((requested?.path ?? null) === path) return;
    if (dirty) setLeaving("switch");
    else setNote(requested);
  }, [requested, path, dirty]);

  function leave(what: Leave) {
    if (dirty) {
      setLeaving(what);
      return;
    }
    finish(what);
  }

  function finish(what: Leave) {
    setLeaving(null);
    setFixing(false);
    setError(null);
    if (what === "close") onClose();
    if (what === "switch") setNote(requested);
  }

  function keep() {
    if (leaving === "switch" && note) onKeep(note);
    setLeaving(null);
  }

  function startFix() {
    if (!full) return;
    setDraft(full.text);
    setError(null);
    setFixing(true);
  }

  async function save() {
    if (!full || !path || busy || !canSave(full.text, draft)) return;
    const text = draft.trim();
    setBusy(true);
    setError(null);
    try {
      const saved = await saveNote(path, text, full.version);
      version.current = saved.version;
      setFull({ ...full, text, version: saved.version, links: linksLeft(text, full.links) });
      setFixing(false);
      refreshLinks(path);
      onChanged();
    } catch (err) {
      setError(saveError(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!path) return;
    setConfirmDelete(false);
    setBusy(true);
    setError(null);
    try {
      await deleteNote(path);
      onChanged();
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function applyMark(target: string, marked: MarkedNote, text?: string) {
    version.current = marked.version;
    setFull((now) =>
      now && now.path === target
        ? {
            ...now,
            text: text ?? now.text,
            pinned: marked.pinned,
            list: marked.list,
            back_on: marked.back_on,
            version: marked.version,
          }
        : now
    );
  }

  async function togglePin() {
    if (!full || !path || busy) return;
    setBusy(true);
    setError(null);
    try {
      applyMark(path, await markNote(path, { pinned: !full.pinned }));
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function makeList() {
    if (!full || !path || busy) return;
    const text = asList(full.text);
    setBusy(true);
    setError(null);
    if (text !== full.text) {
      try {
        const saved = await saveNote(path, text, version.current);
        version.current = saved.version;
        setFull((now) => (now && now.path === path ? { ...now, text, version: saved.version } : now));
      } catch (err) {
        setError(saveError(err));
        setBusy(false);
        return;
      }
    }
    try {
      applyMark(path, await markNote(path, { list: true }), text);
      onChanged();
      const { list_id: id } = await readNote(path);
      if (id) showList(id);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function showList(id: string) {
    onClose();
    openList(id);
  }

  async function plainText() {
    if (!full || !path || busy) return;
    setBusy(true);
    setError(null);
    try {
      applyMark(path, await markNote(path, { list: false }));
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function addImageText(read: string) {
    if (!full || !path || busy) return;
    const text = withImageText(full.text, read);
    setBusy(true);
    setError(null);
    try {
      const saved = await saveNote(path, text, version.current);
      version.current = saved.version;
      setFull((now) => (now && now.path === path ? { ...now, text, version: saved.version } : now));
      onChanged();
    } catch (err) {
      setError(saveError(err));
    } finally {
      setBusy(false);
    }
  }

  function applyMove(result: MovedNote) {
    if (!note) return;
    const moved: Note = { ...note, path: result.path, topic: result.topic, folder: "notes" };
    setMoving(false);
    setNote(moved);
    onMoved(moved);
    onChanged();
  }

  async function quickMove(topic: string) {
    if (!path || busy) return;
    setBusy(true);
    setError(null);
    try {
      applyMove(await moveNote(path, topic));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void save();
    }
  }

  let footer = null;
  if (note && canFix(note.folder)) {
    footer = fixing ? (
      <>
        <Button
          className={FOOTER_BUTTON}
          disabled={busy || !full || !canSave(full.text, draft)}
          onClick={save}
        >
          Save
        </Button>
        <Button variant="outline" className={FOOTER_BUTTON} disabled={busy} onClick={() => leave("cancel")}>
          Cancel
        </Button>
      </>
    ) : (
      <>
        <Button
          variant="outline"
          className={FOOTER_BUTTON}
          disabled={busy || !full}
          onClick={startFix}
        >
          Fix
        </Button>
        <Button
          variant="outline"
          className={FOOTER_BUTTON}
          disabled={busy || !full}
          onClick={togglePin}
        >
          {full?.pinned ? "Unpin" : "Pin"}
        </Button>
        {full && <NoteShareMenu key={full.path} full={full} className={FOOTER_BUTTON} onAsked={onClose} />}
        <Button
          variant="destructive"
          className={FOOTER_BUTTON}
          disabled={busy}
          onClick={() => setConfirmDelete(true)}
        >
          Delete
        </Button>
      </>
    );
  } else if (note && full) {
    footer = <NoteShareMenu key={full.path} full={full} className={FOOTER_BUTTON} onAsked={onClose} />;
  }

  const isList = full !== null && full.list !== null;
  const imageText = full ? imageTextToAdd(full.text, full.image_text) : "";
  const page = full ? shownLink(full.text, full.links, isList) : null;
  let title = "Note";
  let description = note ? noteFacts(note, new Date()) : undefined;
  if (isList) {
    title = listTitle(full.text);
    description = `List${full.pinned ? " · pinned" : ""}`;
  }

  return (
    <DetailPanel
      open={note !== null}
      title={title}
      description={description}
      onClose={() => leave("close")}
      footer={footer}
    >
      {fixing ? (
        <Textarea
          autoFocus
          rows={8}
          value={draft}
          disabled={busy}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label="Note text"
          className="min-h-48 text-base sm:text-sm"
        />
      ) : (
        <>
          {!error && full === null && <p className="text-sm text-muted-foreground">Loading…</p>}
          {full !== null && !(page && isLinkOnly(full.text)) && <NoteText text={full.text} />}
          {page && <LinkPage link={page} />}
          {imageText && note && (
            <ImageTextFold
              text={imageText}
              canAdd={canFix(note.folder)}
              busy={busy}
              onAdd={() => void addImageText(imageText)}
            />
          )}
        </>
      )}
      {full !== null && !fixing && note && canFix(note.folder) && (
        <div className="flex flex-wrap gap-2">
          {full.list_id && (
            <Button variant="outline" disabled={busy} className="min-h-11 sm:min-h-0" onClick={() => full.list_id && showList(full.list_id)}>
              Open the list
            </Button>
          )}
          <Button variant="ghost" disabled={busy} className="min-h-11 sm:min-h-0" onClick={full.list ? plainText : makeList}>
            {full.list ? "Back to plain text" : "Make this a list"}
          </Button>
        </div>
      )}
      {full !== null && !fixing && note && canFix(note.folder) && (
        <BringBack
          key={full.path}
          on={full.back_on ?? null}
          today={localDay(new Date())}
          busy={busy}
          problem={backProblem}
          onPick={(on) => void bringBackOn(on)}
          onClear={() => void bringBackOn(null)}
        />
      )}
      {full !== null && !fixing && note && canFix(note.folder) && (
        <FiledUnder
          full={full}
          topics={topics}
          busy={busy}
          onQuick={(topic) => void quickMove(topic)}
          onMore={() => setMoving(true)}
        />
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {note && <p className="text-xs text-muted-foreground">Stored as {note.path}</p>}
      {note && !canFix(note.folder) && (
        <p className="text-xs text-muted-foreground">Written by an agent. Read-only here.</p>
      )}

      <MoveDialog
        note={moving && full ? full : null}
        topics={topics}
        onClose={() => setMoving(false)}
        onMoved={applyMove}
      />

      <Dialog open={leaving !== null} onOpenChange={(open) => !open && keep()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard your changes?</DialogTitle>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={keep}>
              Keep editing
            </Button>
            <Button variant="destructive" onClick={() => leaving && finish(leaving)}>
              Discard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this note?</DialogTitle>
            <DialogDescription>
              It leaves your notes. It can be brought back from the notes folder's history.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={remove}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DetailPanel>
  );
}

const PILL = "min-h-11 rounded-full px-3.5 text-ink-2 sm:min-h-0";

interface FiledUnderProps {
  full: FullNote;
  topics: Topic[];
  busy: boolean;
  onQuick: (topic: string) => void;
  onMore: () => void;
}

function FiledUnder({ full, topics, busy, onQuick, onMore }: FiledUnderProps) {
  const filed = filedText(full);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-ink-2">
        {filed ? (
          <>
            {filed.lead}
            <strong className="font-semibold text-ink">{filed.topic}</strong>
            {filed.tail}
          </>
        ) : (
          "Not filed yet."
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        {full.topic && (
          <Button
            variant="outline"
            aria-pressed
            tabIndex={-1}
            className={`${PILL} pointer-events-none bg-raised text-ink`}
          >
            {full.topic}
          </Button>
        )}
        {quickTopics(topics, full.topic).map((topic) => (
          <Button
            key={topic.name}
            variant="outline"
            disabled={busy}
            className={PILL}
            onClick={() => onQuick(topic.name)}
          >
            {topic.name}
          </Button>
        ))}
        <Button variant="outline" disabled={busy} className={PILL} onClick={onMore}>
          Move to…
        </Button>
      </div>
    </div>
  );
}
