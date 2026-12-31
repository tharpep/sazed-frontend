import { createContext } from "react";

export const CaptureContext = createContext<(() => void) | undefined>(undefined);
