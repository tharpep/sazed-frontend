import { useState, type Ref } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { change } from "./store";

const TAP = "h-11 desk:h-8";
const MOST = 50;

interface AddToListProps {
  list: string;
  inputRef: Ref<HTMLTextAreaElement>;
  onAdded: () => void;
  onNote: () => void;
}

export function AddToList({ list, inputRef, onAdded, onNote }: AddToListProps) {
  const [text, setText] = useState("");
  const lines = text.split("\n").filter((line) => line.trim());
  const add = () => {
    if (!lines.length || lines.length > MOST) return;
    void change(list, ...lines.map((line) => ({ do: "add" as const, text: line.trim() })));
    onAdded();
  };
  return (
    <div className="flex flex-col gap-3">
      <Textarea
        ref={inputRef}
        aria-label="Add to this list"
        placeholder="Paste a link or type a thing, one per line"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey) || e.nativeEvent.isComposing) return;
          e.preventDefault();
          add();
        }}
        className="max-h-[40dvh]"
      />
      {lines.length > MOST && <p className="text-meta text-destructive">Up to {MOST} at a time.</p>}
      <div className="flex gap-2">
        <Button disabled={!lines.length || lines.length > MOST} className={TAP} onClick={add}>
          {lines.length > 1 ? `Add ${lines.length}` : "Add"}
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
