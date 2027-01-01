export const STATES = ["empty", "away", "waiting", "typing", "answering", "health", "widget", "recap", "routine", "asking", "handover", "offline", "failed", "game", "alert", "kept", "worst"] as const;
export type State = (typeof STATES)[number];

export const STATE_LABEL: Record<State, string> = {
  empty: "Just opened",
  away: "Opened, Sazed away",
  waiting: "Opened again midway",
  typing: "Typing",
  answering: "Working",
  health: "Answer",
  widget: "Answer with a card",
  recap: "Answer from Sazed",
  routine: "Routine running",
  asking: "Asks first",
  handover: "Hands it over",
  offline: "Asked, Sazed away",
  failed: "Model failed",
  game: "In a game",
  alert: "PC alert",
  kept: "Kept in the corner",
  worst: "Longest case",
};

export interface Routine {
  id: string;
  name: string;
  does: string;
  icon: "pc" | "game" | "study" | "build" | "recap";
  needsSazed?: boolean;
  goes: State;
}

export const ROUTINES: Routine[] = [
  { id: "health", name: "Check my PC", does: "Crashes, space, security", icon: "pc", goes: "answering" },
  { id: "game", name: "Game", does: "Steam, Discord, music", icon: "game", goes: "game" },
  { id: "study", name: "Study", does: "Notes, browser, timer", icon: "study", goes: "routine" },
  { id: "build", name: "Build", does: "Editor, terminal, board", icon: "build", goes: "routine" },
  { id: "recap", name: "Where was I?", does: "From your notes", icon: "recap", needsSazed: true, goes: "recap" },
];

export interface Finding {
  title: string;
  figure?: string;
  means: string;
  tone: "err" | "warn";
}

export const FINDINGS: Finding[] = [
  {
    title: "Game streaming keeps crashing",
    figure: "212 times in 7 days",
    means: "It stops and starts again about 30 times a day. Update it, or turn it off if you don't stream.",
    tone: "err",
  },
  { title: "Drive C is nearly full", figure: "41 of 512 GB free", means: "Windows updates can fail when space runs out.", tone: "err" },
  { title: "22 programs start with Windows", means: "Turning off the ones you don't use makes sign-in faster.", tone: "warn" },
];

export const WORST: Finding[] = [
  { title: "Antivirus is off", figure: "Since yesterday", means: "Nothing is checking new files. Turn it back on in Windows Security.", tone: "err" },
  {
    title: "ExtremelyLongVendorNameHardwareMonitoringBackgroundService.exe keeps crashing",
    figure: "1,284 times in 7 days",
    means: "It stops and starts again about 183 times a day. Update it from its maker's site, or uninstall it if you don't know what it is for.",
    tone: "err",
  },
  ...FINDINGS.slice(1),
  { title: "4 programs are open to your network", means: "Other devices on this Wi-Fi may be able to reach them.", tone: "warn" },
];
