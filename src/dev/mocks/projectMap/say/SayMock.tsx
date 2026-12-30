import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { ProjectMapMock } from "../ProjectMapMock";
import { SAY_SETS, type SaySet } from "./seeds";
import { createSayServer } from "./server";

const DRAFT = "This sounds like a forecast. It is more about the light.";

function Say({ set, panel, draft, moved }: { set: SaySet; panel: string | null; draft: boolean; moved: boolean }) {
  const [server] = useState(() => {
    const key = "sazed:say:fernway";
    if (draft && panel) localStorage.setItem(key, JSON.stringify({ drafts: { [panel]: DRAFT } }));
    else localStorage.removeItem(key);
    return createSayServer(set, moved);
  });
  return <ProjectMapMock said={server} panel={panel} />;
}

export function SayMock() {
  const [search] = useSearchParams();
  const set = SAY_SETS.find((s) => s === search.get("data")) ?? "none";
  return <Say key={set} set={set} panel={search.get("open")} draft={search.has("draft")} moved={search.has("moved")} />;
}
