import { useEffect, useRef, useState, type Ref } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { Problem } from "./panels";
import { change, useLists } from "./store";

const TAP = "h-11 desk:h-8";
const MOST = 50;
const LONGEST = 2000;

interface AddToListProps {
  list: string;
  inputRef: Ref<HTMLTextAreaElement>;
  onAdded: () => void;
  onNote: () => void;
}

export function AddToList({ list, inputRef, onAdded, onNote }: AddToListProps) {
  const [text, setText] = useState("");
  const lines = text.split("\n").filter((line) => line.trim());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const problem = useLists((s) => s.problem);
  const wrong = lines.length > MOST ? `Up to ${MOST} at a time.` : lines.some((line) => line.trim().length > LONGEST) ? "One line is too long." : null;
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  const add = async () => {
    if (!lines.length || wrong || busy) return;
    setBusy(true);
    const kept = await change(list, ...lines.map((line) => ({ do: "add" as const, text: line.trim() })));
    if (!here.current) return;
    setBusy(false);
    setFailed(!kept);
    if (kept) onAdded();
  };
  return (
    <div className="flex flex-col gap-3">
      <Textarea
        ref={inputRef}
        aria-label="Add to this list"
        placeholder="Paste a link or type a thing, one per line"
        value={text}
        readOnly={busy}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey) || e.nativeEvent.isComposing) return;
          e.preventDefault();
          void add();
        }}
        className="max-h-[40dvh]"
      />
      {wrong && <Problem text={wrong} />}
      {failed && problem && <Problem text={problem} />}
      <div className="flex gap-2">
        <Button disabled={!lines.length || wrong !== null || busy} className={TAP} onClick={() => void add()}>
          {busy ? "Adding…" : lines.length > 1 ? `Add ${lines.length}` : "Add"}
        </Button>
        {!text && (
          <Button variant="ghost" className={TAP} onClick={onNote}>
            Write a note instead
          </Button>
        )}
      </div>
    </div>
  );
}
