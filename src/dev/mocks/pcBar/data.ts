import type { Report, Turn, View } from "@/pc/bridge";

const routines: View["routines"] = [{ id: "health", name: "Check my PC", does: "Crashes, space, security" }];

const REPORT: Report = {
  findings: [
    {
      id: "crash",
      level: "fix",
      title: "Streamer.exe crashed 212 times in the last 7 days",
      detail: "Windows recorded 212 crashes of Streamer.exe. That is about 30 a day. Last crash: 2026-12-30 16:17.",
      means: "A program that keeps crashing is broken, out of date or clashing with something else on the PC.",
      next: "Update or reinstall the program, or uninstall it in Settings under Apps if you do not use it.",
    },
    {
      id: "drive",
      level: "fix",
      title: "Drive C has only 41 GB free (8%)",
      detail: "41 GB free out of 512 GB. Windows is installed on this drive.",
      means: "When a drive is nearly full, updates can fail and programs can slow down or lose work.",
      next: "Open Settings, then System, then Storage, and see what takes the most room before you delete anything.",
    },
    {
      id: "scan",
      level: "look",
      title: "Microsoft Defender has never run a full virus scan",
      detail: "No full scan is on record. The last quick scan was 0 days ago.",
      means: "A quick scan looks only in the usual places, while a full scan checks every file.",
      next: "Open Windows Security and run a full scan when the PC can stay on.",
    },
  ],
  passed: ["Defender is on and up to date", "The Windows firewall is on"],
  unchecked: [],
};

const WORST: Report = {
  findings: [
    ...Array.from({ length: 6 }, (_, i) => ({
      ...REPORT.findings[0],
      id: `crash-${i}`,
      title: `ExtremelyLongVendorNameHardwareMonitoringBackgroundService${i}.exe crashed 1,284 times in the last 7 days`,
    })),
    ...REPORT.findings.slice(1),
  ],
  passed: [],
  unchecked: [{ check: "the firewall", reason: "Windows did not answer in time" }],
};

const done = (report: Report): View["work"] => ({ state: "done", id: "health", at: "Jan 1, 2:14 pm", report });

const turn = (asked: string, said: string, state: Turn["state"] = "done", why = ""): Turn => ({ asked, said, state, why });

export const PORT = turn(
  "how do I find which process is using port 3000?",
  "1. Open **PowerShell**.\n2. Run this:\n   ```powershell\n   Get-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess\n   ```\n3. The name is in the `ProcessName` column.",
);

const LONG = turn(
  "explain everything about every sorting algorithm I might be asked about in an interview, with how fast each one is and when I would pick it over the others",
  `## The short answer\n\nUse the sort your language ships with.\n\n| Sort | Typical | Worst | Pick it when |\n| --- | --- | --- | --- |\n| Merge | n log n | n log n | order of equal items matters |\n| Quick | n log n | n² | memory is tight |\n| Insertion | n² | n² | the list is short or nearly sorted |\n\n\`\`\`\nGet-ChildItem -Path C:\\Users\\someone\\AppData\\Local\\Packages\\AVeryLongFolderNameWithoutAnySpaces_8wekyb3d8bbwe -Recurse | Sort-Object Length\n\`\`\`\n\nSee [the guide](https://example.com/a/very/long/address/that/does/not/stop/anywhere/near/the/edge).\n\n${Array.from({ length: 8 }, (_, i) => `- Point ${i + 1}: a pivot that splits badly makes quicksort slow, so most versions pick it at random.`).join("\n")}`,
  "cut",
);

const talk = (...turns: Turn[]): View => ({ routines, sazed: "ready", work: null, talk: turns });

export const VIEWS: Record<string, { view: View; onWork?: boolean }> = {
  empty: { view: { routines, sazed: "ready", work: null, talk: [] } },
  away: { view: { routines, sazed: "away", work: null, talk: [] } },
  off: { view: { routines, sazed: "off", work: null, talk: [] } },
  back: { view: { routines, sazed: "ready", work: done(REPORT), talk: [] } },
  real: { view: { routines, sazed: "ready", work: done(REPORT), talk: [] }, onWork: true },
  worst: { view: { routines, sazed: "away", work: done(WORST), talk: [] }, onWork: true },
  clear: { view: { routines, sazed: "ready", work: done({ ...REPORT, findings: [] }), talk: [] }, onWork: true },
  loading: { view: { routines, sazed: "ready", work: { state: "running", id: "health" }, talk: [] }, onWork: true },
  error: { view: { routines, sazed: "ready", work: { state: "failed", id: "health", why: "It took longer than two minutes, so it was stopped." }, talk: [] }, onWork: true },
  answer: { view: talk(PORT), onWork: true },
  followup: { view: talk(PORT, turn("and how do I stop it?", "Run `Stop-Process -Id` with the number from the `Id` column. Anything unsaved in that program is lost.")), onWork: true },
  starting: { view: talk(turn(PORT.asked, "", "starting")), onWork: true },
  thinking: { view: talk(PORT, turn("and how do I stop it?", "", "thinking")), onWork: true },
  long: { view: talk(LONG), onWork: true },
  stopped: { view: talk(turn(PORT.asked, "1. Open **PowerShell**.", "stopped")), onWork: true },
  stoppedearly: { view: talk(turn(PORT.asked, "", "stopped")), onWork: true },
  brokeoff: { view: talk(turn(PORT.asked, "1. Open **PowerShell**.", "failed", "The local model stopped before it finished.")), onWork: true },
  noanswer: { view: talk(turn(PORT.asked, "", "failed", "The local part isn't installed on this PC.")), onWork: true },
  both: { view: { ...talk(LONG), work: done(REPORT) } },
};
