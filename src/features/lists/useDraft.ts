import { useEffect, useRef, useState } from "react";
import { create } from "zustand";

/** Words that did not save, by what they were typed for, so closing a panel does not lose them. */
export const useUnsent = create<Record<string, string | undefined>>(() => ({}));

const newest = new Map<string, number>();

/** Saves words and holds on to them when that fails, unless newer words for the same thing were sent since. */
export function saveWords(name: string, text: string, save: () => Promise<boolean>) {
  const mine = (newest.get(name) ?? 0) + 1;
  newest.set(name, mine);
  useUnsent.setState({ [name]: undefined });
  void save().then((kept) => !kept && newest.get(name) === mine && useUnsent.setState({ [name]: text }));
}

export function useDraft(name: string, value: string, save: (text: string) => Promise<boolean>) {
  const [typed, setTyped] = useState<string | null>(null);
  const unsent = useUnsent((s) => s[name]);
  const draft = typed ?? unsent ?? null;
  const live = useRef({ draft, value, save });
  useEffect(() => {
    live.current = { draft, value, save };
  });
  const keep = () => {
    const now = live.current;
    if (now.draft === null) return;
    live.current = { ...now, draft: null };
    setTyped(null);
    const text = now.draft.trim();
    if (text === now.value.trim()) useUnsent.setState({ [name]: undefined });
    else saveWords(name, text, () => now.save(text));
  };
  const last = useRef(keep);
  useEffect(() => {
    last.current = keep;
  });
  useEffect(() => () => last.current(), []);
  return { value: draft ?? value, set: setTyped, keep };
}
