import { useEffect, useRef, useState } from "react";

/** Words that did not save, by what they were typed for, so closing a panel does not lose them. */
export const unsent = new Map<string, string>();

export function useDraft(value: string, save: (text: string) => Promise<boolean> | void, name = "") {
  const [draft, setDraft] = useState<string | null>(unsent.get(name) ?? null);
  const live = useRef({ draft, value, save });
  useEffect(() => {
    live.current = { draft, value, save };
  });
  const keep = () => {
    const now = live.current;
    live.current = { ...now, draft: null };
    setDraft(null);
    unsent.delete(name);
    if (now.draft !== null && now.draft.trim() !== now.value.trim()) {
      const text = now.draft.trim();
      void Promise.resolve(now.save(text)).then((kept) => {
        if (kept !== false) return;
        if (name) unsent.set(name, text);
        setDraft((current) => current ?? text);
      });
    }
  };
  const last = useRef(keep);
  useEffect(() => {
    last.current = keep;
  });
  useEffect(() => () => last.current(), []);
  return { value: draft ?? value, set: setDraft, keep };
}
