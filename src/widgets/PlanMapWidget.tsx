import { useMemo } from "react";

import type { ResolvedMap } from "@/api/plans";
import { viewMap } from "@/features/plans/map/model";
import { PlanMapCard } from "@/features/plans/map/PlanMapCard";

export interface PlanMapWidgetProps {
  slug: string;
  version: number;
  title?: string | null;
  map: ResolvedMap;
  onOpenStop?: (id: string) => void;
}

export function PlanMapWidget({ slug, version, title, map, onOpenStop }: PlanMapWidgetProps) {
  const view = useMemo(() => viewMap(map), [map]);
  return <PlanMapCard title={title ?? slug} version={version} map={view} onOpen={onOpenStop} />;
}
