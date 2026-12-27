import { Map as MapIcon } from "lucide-react";

import type { LiveMap } from "@/api/live";
import { ListRow, ListSection } from "@/components/system";

import { ago } from "./format";
import { useLiveNav } from "./liveNav";
import { Section } from "./Section";

export function Maps({ maps, nowMs }: { maps: LiveMap[]; nowMs: number }) {
  const nav = useLiveNav();
  if (maps.length === 0) return null;
  return (
    <Section title="Maps" aside="from active plans">
      <ListSection>
        {maps.map((map) => (
          <ListRow
            key={map.slug}
            leading={<MapIcon aria-hidden="true" className="text-ink-2" />}
            title={map.title}
            meta={map.updated_at ? `saved ${ago(map.updated_at, nowMs)}` : undefined}
            onClick={() => nav.openItem({ kind: "plan", id: map.slug })}
          />
        ))}
      </ListSection>
    </Section>
  );
}
