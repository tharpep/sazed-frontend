import { createContext, useContext } from "react";

export type SheetTarget =
  | { kind: "account"; id: string }
  | { kind: "bill"; id: string }
  | { kind: "manual"; id?: string }
  | { kind: "correct"; accountId: string; snapshotId: string };

export const OpenSheetContext = createContext<(target: SheetTarget) => void>(() => {});

export const useOpenSheet = () => useContext(OpenSheetContext);
