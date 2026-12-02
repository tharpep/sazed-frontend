import { create } from "zustand";

import { loadPin, resolvePin, savePin, type Pinnable } from "@/components/shell/pinnedView";

interface UiState {
  privateRevealed: boolean;
  togglePrivate: () => void;
  hidePrivate: () => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
  pin: Pinnable | null;
  setPin: (key: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  privateRevealed: false,
  togglePrivate: () => set((state) => ({ privateRevealed: !state.privateRevealed })),
  hidePrivate: () => set({ privateRevealed: false }),
  settingsOpen: false,
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  pin: loadPin(),
  setPin: (key) => {
    savePin(key);
    set({ pin: resolvePin(key) });
  },
}));
