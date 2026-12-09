import { useEffect, useState } from "react";

import { listProjects } from "@/api/projects";

export function useProjectTitles(needed: boolean): ReadonlyMap<string, string> {
  const [titles, setTitles] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    if (!needed) return;
    let live = true;
    listProjects().then(
      (projects) => live && setTitles(new Map(projects.map((p) => [p.slug, p.title]))),
      () => undefined
    );
    return () => {
      live = false;
    };
  }, [needed]);
  return titles;
}
