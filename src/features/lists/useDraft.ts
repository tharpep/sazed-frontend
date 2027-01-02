import { useEffect, useRef, useState } from "react";

export function useDraft(value: string, save: (text: string) => Promise<boolean> | void) {
  const [draft, setDraft] = useState<string | null>(null);
  const live = useRef({ draft, value, save });
  useEffect(() => {
    live.current = { draft, value, save };
  });
  const keep = () => {
    const now = live.current;
    live.current = { ...now, draft: null };
    setDraft(null);
    if (now.draft !== null && now.draft.trim() !== now.value.trim()) {
      const text = now.draft.trim();
      void Promise.resolve(now.save(text)).then((kept) => kept === false && setDraft((current) => current ?? text));
    }
  };
  const last = useRef(keep);
  useEffect(() => {
    last.current = keep;
  });
  useEffect(() => () => last.current(), []);
  return { value: draft ?? value, set: setDraft, keep };
}
