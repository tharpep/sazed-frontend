import { useEffect, useRef, useState } from "react";

export function useDraft(value: string, save: (text: string) => void) {
  const [draft, setDraft] = useState<string | null>(null);
  const live = useRef({ draft, value, save });
  useEffect(() => {
    live.current = { draft, value, save };
  });
  const keep = () => {
    const now = live.current;
    live.current = { ...now, draft: null };
    setDraft(null);
    if (now.draft !== null && now.draft.trim() !== now.value.trim()) now.save(now.draft.trim());
  };
  const last = useRef(keep);
  useEffect(() => {
    last.current = keep;
  });
  useEffect(() => () => last.current(), []);
  return { value: draft ?? value, set: setDraft, keep };
}
