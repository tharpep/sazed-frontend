import { useIsMobile } from "@/hooks/useIsMobile";

export type PanelSize = "narrow" | "wide";

export function usePanelSize(): PanelSize {
  return useIsMobile() ? "narrow" : "wide";
}
