import type { Report, View } from "@/pc/bridge";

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

export const VIEWS: Record<string, { view: View; onWork?: boolean }> = {
  empty: { view: { routines, sazed: "ready", work: null } },
  away: { view: { routines, sazed: "away", work: null } },
  off: { view: { routines, sazed: "off", work: null } },
  back: { view: { routines, sazed: "ready", work: done(REPORT) } },
  real: { view: { routines, sazed: "ready", work: done(REPORT) }, onWork: true },
  worst: { view: { routines, sazed: "away", work: done(WORST) }, onWork: true },
  clear: { view: { routines, sazed: "ready", work: done({ ...REPORT, findings: [] }) }, onWork: true },
  loading: { view: { routines, sazed: "ready", work: { state: "running", id: "health" } }, onWork: true },
  error: { view: { routines, sazed: "ready", work: { state: "failed", id: "health", why: "It took longer than two minutes, so it was stopped." } }, onWork: true },
};
