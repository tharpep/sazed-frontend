import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

import { createUseLoad, readSet } from "./use/data";
import { UsePage } from "./use/UsePage";

export default function Mock() {
  const [search] = useSearchParams();
  const set = readSet(search.get("data"));
  const failRefresh = search.get("fail") === "refresh";
  const load = useMemo(() => createUseLoad(set, failRefresh), [set, failRefresh]);
  return <UsePage key={`${set}:${failRefresh}`} load={load} />;
}
