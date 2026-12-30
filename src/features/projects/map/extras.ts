import type { ReactNode } from "react";

import type { ProjectMap } from "@/api/projectMap";

import type { Target } from "./usePanelTrail";

export type MarkFor = (targets: Target[]) => ReactNode;

export interface PanelExtras {
  title?: string;
  first?: ReactNode;
  footer?: ReactNode;
}

export interface MapExtras {
  head: (open: (target: Target) => void) => ReactNode;
  mark: MarkFor;
  entry: ReactNode;
  panel: (data: ProjectMap, target: Target, onGo: (target: Target) => void) => PanelExtras;
}
