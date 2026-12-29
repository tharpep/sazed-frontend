import { useEffect, useState } from "react";

import { errorText } from "@/api/homelab";
import { captureNote, markNote } from "@/api/notes";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { newListText } from "./lists";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (path: string) => void;
}

export function NewListDialog({ open, onClose, onCreated }: Props) {
  const [name, setName] = useState("");
  const [items, setItems] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName("");
    setItems("");
    setProblem(null);
    setError(null);
    setPath(null);
  }, [open]);

  async function create() {
    if (path === null && name.trim() === "") {
      setProblem("Give the list a name.");
      return;
    }
    setProblem(null);
    setError(null);
    setBusy(true);
    let saved = path;
    try {
      if (saved === null) {
        const { path: kept, repeat } = await captureNote(newListText(name, items));
        if (repeat) {
          setProblem("That link is already a note. Give the list a name.");
          setBusy(false);
          return;
        }
        saved = kept;
        setPath(saved);
      }
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
      return;
    }
    try {
      await markNote(saved, { list: true, pinned: true });
    } catch (err) {
      setError(`Saved the note, but couldn't make it a list: ${errorText(err)}`);
      setBusy(false);
      return;
    }
    setBusy(false);
    onCreated(saved);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New list</DialogTitle>
          <DialogDescription>It stays pinned at the top of Notes.</DialogDescription>
        </DialogHeader>
        <Input
          aria-label="List name"
          placeholder="Groceries"
          value={name}
          disabled={busy}
          aria-invalid={problem !== null}
          onChange={(e) => {
            setName(e.target.value);
            setProblem(null);
          }}
          className="min-h-11 sm:min-h-0"
        />
        <Textarea
          aria-label="Items"
          placeholder="One item per line"
          value={items}
          disabled={busy}
          onChange={(e) => setItems(e.target.value)}
        />
        {problem && <p className="text-caption text-destructive">{problem}</p>}
        {error && <p className="text-caption text-destructive">{error}</p>}
        <Button disabled={busy} className="min-h-11 sm:min-h-0" onClick={() => void create()}>
          Create
        </Button>
      </DialogContent>
    </Dialog>
  );
}
