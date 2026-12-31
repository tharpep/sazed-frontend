import { useEffect, useRef, useState } from "react";
import { SquareCheck } from "lucide-react";

import { errorText } from "@/api/homelab";
import { fileNote, listNotes, listTopics, type Note, type NoteFolder, type NotesResult, type Topic } from "@/api/notes";
import { ToolsRow } from "@/components/shell/ToolsRow";
import { EmptyState } from "@/components/system";
import { Button } from "@/components/ui/button";
import { CaptureBox } from "./CaptureBox";
import { useCaptureQueue } from "./captureQueue";
import { isFillingIn } from "./links";
import { MoveDialog } from "./MoveDialog";
import { NewListDialog } from "./NewListDialog";
import { clearNoteRequest, filedCopy, readFiled, useNoteRequest } from "./noteRequest";
import { NoteSheet } from "./NoteSheet";
import { NoteHits, NotesSearch } from "./NotesSearch";
import { searchNotes } from "./search";
import { NoteWall } from "./NoteWall";
import { PendingCaptures } from "./PendingCaptures";
import { PinnedBlock } from "./PinnedBlock";
import { NotesMerge, useNotesMerge } from "./NotesMerge";
import { TopicBar } from "./TopicBar";

const LIMIT = 100;
const FILL_IN_POLL_MS = 5000;
const ALL = "all";
const AGENTS = "agents";
const TOPIC_PREFIX = "topic:";
const NO_TOPICS: Topic[] = [];

const chipClass = "min-h-11 shrink-0 rounded-full px-3.5 text-ink-2 aria-pressed:bg-raised aria-pressed:text-ink sm:min-h-0";

function topicChip(name: string): string {
  return `${TOPIC_PREFIX}${name}`;
}

function topicOf(chip: string): string | undefined {
  return chip.startsWith(TOPIC_PREFIX) ? chip.slice(TOPIC_PREFIX.length) : undefined;
}

function queryFor(chip: string): { folders: NoteFolder[]; topic?: string } {
  if (chip === AGENTS) return { folders: ["claude"] };
  const topic = topicOf(chip);
  if (topic !== undefined) return { folders: ["notes"], topic };
  return { folders: ["inbox", "notes"] };
}

interface Loaded extends NotesResult {
  chip: string;
  q: string;
}

export function NotesPage() {
  const [chosen, setChosen] = useState(ALL);
  const [q, setQ] = useState("");
  const [manualReloads, setReloads] = useState(0);
  const queue = useCaptureQueue();
  const reloads = manualReloads + queue.version;
  const [open, setOpen] = useState<Note | null>(null);
  const [moving, setMoving] = useState<Note | null>(null);
  const [newList, setNewList] = useState(false);
  const [pinned, setPinned] = useState<Note[] | null>(null);
  const [topics, setTopics] = useState<Topic[]>(NO_TOPICS);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [settled, setSettled] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const asked = useNoteRequest((s) => s.path);
  const foundByMeaning = useRef("");

  const topic = topicOf(chosen);
  const chip = topic !== undefined && !topics.some((t) => t.name === topic) ? ALL : chosen;

  function reload() {
    setReloads((n) => n + 1);
  }

  function listCreated(path: string) {
    setNewList(false);
    reload();
    fileNote(path).then(reload, () => undefined);
  }

  useEffect(() => {
    let current = true;
    listNotes({ folders: ["inbox", "notes"], pinned: true, limit: 50 }).then(
      (result) => {
        if (current) setPinned(result.notes);
      },
      () => undefined
    );
    return () => {
      current = false;
    };
  }, [reloads]);

  useEffect(() => {
    let current = true;
    listTopics().then(
      (result) => {
        if (current) setTopics(result.topics);
      },
      () => undefined
    );
    return () => {
      current = false;
    };
  }, [reloads]);

  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const search = `${chip}\n${q}`;
        const steps = searchNotes(
          { ...queryFor(chip), q, limit: LIMIT },
          { meaningKnown: foundByMeaning.current === search, wanted: () => current }
        );
        for await (const { result, meaning } of steps) {
          if (!current) return;
          foundByMeaning.current = meaning ? search : "";
          setLoaded({ ...result, chip, q });
          setError(null);
        }
      } catch (err) {
        if (current) setError(errorText(err));
      }
      if (current) setSettled((n) => n + 1);
    }
    load();
    return () => {
      current = false;
    };
  }, [chip, q, reloads]);

  const fillingIn = loaded?.notes.some((note) => isFillingIn(note, Date.now())) ?? false;

  useEffect(() => {
    if (!fillingIn) return;
    const timer = window.setTimeout(reload, FILL_IN_POLL_MS);
    return () => window.clearTimeout(timer);
  }, [fillingIn, settled]);

  useEffect(() => {
    if (!asked) return;
    let current = true;
    setOpenError(null);
    readFiled(asked).then(
      (note) => {
        if (!current) return;
        setOpen({ ...note, excerpt: note.text, match: null });
        clearNoteRequest();
      },
      (err) => {
        if (!current) return;
        setOpenError(errorText(err));
        clearNoteRequest();
      }
    );
    return () => {
      current = false;
    };
  }, [asked]);

  function openNote(note: Note) {
    clearNoteRequest();
    setOpenError(null);
    setOpen(note);
  }

  const shown = loaded?.chip === chip && Boolean(loaded.q) === Boolean(q) ? loaded : null;
  const merge = useNotesMerge({
    query: queryFor(chip),
    topic: topic !== undefined && chip !== ALL ? topic : null,
    searching: Boolean(q),
    total: shown?.total ?? 0,
    reloads,
    onReload: reload,
  });

  return (
    <div className="flex h-full min-h-0 flex-col bg-bg">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 pb-[calc(2rem+var(--view-strip-space,0px)+var(--capture-space,0px))]">
          <CaptureBox />

          <PendingCaptures items={queue.items} />

          <NotesSearch onQuery={setQ} />

          <ToolsRow
            picker={
              <>
                <div className="flex min-w-0 gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <Button variant="outline" aria-pressed={chip === ALL} onClick={() => setChosen(ALL)} className={chipClass}>
                    All
                  </Button>
                  {topics.map((t) => (
                    <Button
                      key={t.name}
                      variant="outline"
                      aria-pressed={chip === topicChip(t.name)}
                      onClick={() => setChosen(topicChip(t.name))}
                      className={chipClass}
                    >
                      {t.name}
                      <span className="font-mono text-[11px] text-muted-foreground">{t.count}</span>
                    </Button>
                  ))}
                  <Button variant="outline" aria-pressed={chip === AGENTS} onClick={() => setChosen(AGENTS)} className={chipClass}>
                    Agents
                  </Button>
                </div>
                {merge.canSelect && (
                  <Button
                    variant="ghost"
                    aria-pressed={merge.selecting}
                    onClick={merge.toggleSelect}
                    className="ml-auto min-h-11 shrink-0 desk:min-h-0"
                  >
                    <SquareCheck /> {merge.selecting ? "Done" : "Select"}
                  </Button>
                )}
              </>
            }
          />

          {merge.topicBar && <TopicBar {...merge.topicBar} />}

          {chip === ALL && !q && pinned && (
            <PinnedBlock notes={pinned} onOpen={openNote} onNewList={() => setNewList(true)} />
          )}

          {openError && <p className="text-meta text-destructive">Couldn't open that note: {openError}</p>}
          {error && <p className="text-sm text-destructive">Couldn't load notes: {error}</p>}
          {!shown && !error && <p className="text-sm text-muted-foreground">Loading…</p>}
          {shown && (
            <NotesBody
              {...shown}
              pinnedCount={pinned?.length ?? 0}
              onOpen={merge.selecting ? merge.toggle : openNote}
              onMove={setMoving}
              selected={merge.selected}
            />
          )}
          {merge.selecting && <div aria-hidden="true" className="h-20 shrink-0" />}
        </div>
      </div>
      <NotesMerge merge={merge} />
      <NoteSheet
        note={open}
        onClose={() => setOpen(null)}
        latest={open && loaded ? filedCopy(open.path, loaded.notes) : undefined}
        topics={topics}
        onChanged={reload}
        onKeep={setOpen}
        onMoved={setOpen}
      />
      <NewListDialog open={newList} onClose={() => setNewList(false)} onCreated={listCreated} />
      <MoveDialog
        note={moving}
        topics={topics}
        onClose={() => setMoving(null)}
        onMoved={(moved) => {
          setMoving(null);
          if (open?.path === moved.from) {
            setOpen({ ...open, path: moved.path, topic: moved.topic, folder: "notes" });
          }
          reload();
        }}
      />
    </div>
  );
}

interface BodyProps extends Loaded {
  pinnedCount: number;
  onOpen: (note: Note) => void;
  onMove: (note: Note) => void;
  selected?: ReadonlySet<string>;
}

function NotesBody({ chip, q, notes, total, close, pinnedCount, onOpen, onMove, selected }: BodyProps) {
  if (q) return <NoteHits q={q} notes={notes} total={total} close={Boolean(close)} onOpen={onOpen} />;
  const wall = chip === ALL ? notes.filter((note) => !note.pinned) : notes;
  if (wall.length > 0) return <NoteWall notes={wall} onOpen={onOpen} onMove={onMove} selected={selected} />;
  if (chip === ALL && pinnedCount > 0) return null;
  if (chip === AGENTS) return <p className="text-sm text-muted-foreground">No agent notes yet.</p>;
  if (topicOf(chip) !== undefined) return <p className="text-sm text-muted-foreground">No notes under this topic yet.</p>;
  return (
    <EmptyState title="No notes of yours yet">
      What you type or dictate here is saved as a note. You never pick a folder.
    </EmptyState>
  );
}
