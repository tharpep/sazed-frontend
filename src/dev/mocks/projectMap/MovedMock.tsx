import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import { MOVED_SETS, createVisit } from "./movedData";
import { ProjectMapMock } from "./ProjectMapMock";

export function MovedMock() {
  const [search] = useSearchParams();
  const set = MOVED_SETS.find((s) => s === search.get("data")) ?? "many";
  const visit = useMemo(() => createVisit(set), [set]);
  return <ProjectMapMock key={set} visit={visit} />;
}
