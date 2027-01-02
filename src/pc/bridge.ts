export interface Routine {
  id: string;
  name: string;
  does: string;
}

export interface Finding {
  id: string;
  level: "fix" | "look";
  title: string;
  detail: string;
  means: string;
  next: string;
}

export interface Report {
  findings: Finding[];
  passed: string[];
  unchecked: { check: string; reason: string }[];
}

export type Work =
  | { state: "running"; id: string }
  | { state: "done"; id: string; at: string; report: Report }
  | { state: "failed"; id: string; why: string };

export interface Turn {
  asked: string;
  said: string;
  state: "starting" | "thinking" | "done" | "cut" | "stopped" | "failed";
  why: string;
}

export interface View {
  routines: Routine[];
  sazed: "ready" | "away" | "off";
  work: Work | null;
  talk: Turn[];
}

export type Ask =
  | { do: "ready" }
  | { do: "drawn" }
  | { do: "size"; height: number }
  | { do: "run"; id: string }
  | { do: "stop" }
  | { do: "ask"; text: string; more: boolean }
  | { do: "hush" }
  | { do: "hide" };

export interface FromApp {
  view(view: View): void;
  shown(): void;
  hidden(): void;
}

declare global {
  interface Window {
    ipc?: { postMessage(message: string): void };
    sazed?: FromApp;
  }
}

export const ask = (message: Ask) => window.ipc?.postMessage(JSON.stringify(message));
