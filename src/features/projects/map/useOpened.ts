import { useEffect, useMemo, useState } from "react";

import { markOpened, type ProjectMap } from "@/api/projectMap";

import { isMarked } from "./moved";
import { refOf, type Target } from "./usePanelTrail";

export function useOpened(data: ProjectMap | null, top: Target | undefined): ProjectMap | null {
  const [opened, setOpened] = useState<string[]>([]);
  const shown = useMemo(
    () => (data?.moved && opened.length ? { ...data, moved: { ...data.moved, opened: [...data.moved.opened, ...opened] } } : data),
    [data, opened]
  );
  const ref = shown && top && isMarked(shown, top) ? refOf(top) : null;
  const slug = data?.slug;

  useEffect(() => {
    if (!ref || !slug) return;
    setOpened((was) => [...was, ref]);
    markOpened(slug, ref).catch(() => undefined);
  }, [ref, slug]);

  return shown;
}
