import { ListChecks, Pin } from "lucide-react";

import type { Note } from "@/api/notes";
import { ListRow, ListSection } from "@/components/system";
import { Button } from "@/components/ui/button";
import { noteTitle } from "./links";
import { leftLabel, listTitle, openPreview } from "./lists";

interface Props {
  notes: Note[];
  onOpen: (note: Note) => void;
  onNewList: () => void;
}

export function PinnedBlock({ notes, onOpen, onNewList }: Props) {
  if (notes.length === 0) {
    return (
      <ListSection title="Pinned">
        <ListRow
          leading={<ListChecks />}
          title="Start a list"
          description="Pinned notes and lists stay here."
          onClick={onNewList}
        />
      </ListSection>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="text-meta text-muted-foreground">
          Pinned <span className="font-mono">{notes.length}</span>
        </h2>
        <Button variant="ghost" className="min-h-11 sm:min-h-0" onClick={onNewList}>
          New list
        </Button>
      </div>
      <ListSection>
        {notes.map((note) =>
          note.list ? (
            <ListRow
              key={note.path}
              leading={<ListChecks />}
              title={listTitle(note.excerpt)}
              description={openPreview(note.excerpt, note.links)}
              meta={leftLabel(note.list)}
              onClick={() => onOpen(note)}
            />
          ) : (
            <ListRow
              key={note.path}
              leading={<Pin />}
              title={noteTitle(note)}
              description={note.topic ?? "Note"}
              onClick={() => onOpen(note)}
            />
          )
        )}
      </ListSection>
    </div>
  );
}
