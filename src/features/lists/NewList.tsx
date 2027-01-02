import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { Problem } from "./panels";
import { makeList } from "./store";

const TAP = "h-11 desk:h-8";

export function NewList({ problem, onDone }: { problem: string | null; onDone: (id: string | null) => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const make = async () => {
    const said = name.trim();
    if (!said || busy) return;
    setBusy(true);
    const id = await makeList(said);
    setBusy(false);
    if (id) onDone(id);
  };
  return (
    <form
      className="flex max-w-md flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void make();
      }}
    >
      <Input autoFocus aria-label="Name this list" placeholder="Name this list" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={TAP} />
      {problem && <Problem text={problem} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={!name.trim() || busy} className={TAP}>
          {busy ? "Making…" : "Make it"}
        </Button>
        <Button variant="ghost" className={TAP} onClick={() => onDone(null)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
