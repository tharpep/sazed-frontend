import type { ReactNode } from "react";

import type { BuzzKind, KindChange, Repeats } from "@/api/buzzes";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Note, Segmented } from "@/components/system";

import type { BuzzesState } from "./useBuzzes";

type YesNo = "yes" | "no";

function Choice({ label, disabled, children }: { label: string; disabled: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span className="text-body font-medium text-ink">{label}</span>
      <div aria-disabled={disabled} className="aria-disabled:pointer-events-none aria-disabled:opacity-50">
        {children}
      </div>
    </div>
  );
}

export function KindPanel({ kind, open, state, onClose }: { kind: BuzzKind | null; open: boolean; state: BuzzesState; onClose: () => void }) {
  const set = (chosen: boolean, change: KindChange) => {
    if (kind && !chosen) void state.change(kind.id, change);
  };
  const problem = kind && state.problems[kind.id]?.text;
  return (
    <DetailPanel open={open && kind !== null} title={kind?.name ?? ""} description={kind?.when} onClose={onClose}>
      {kind && (
        <>
          <Choice label="When this happens" disabled={state.busy}>
            <Segmented<YesNo>
              label="When this happens"
              value={kind.on ? "yes" : "no"}
              onChange={(v) => set((v === "yes") === kind.on, { on: v === "yes" })}
              options={[
                { value: "yes", label: "Buzz me" },
                { value: "no", label: "Hold it back" },
              ]}
            />
          </Choice>
          {!kind.on && kind.group !== "never" && (
            <Note tone="warn" role="status">
              Your phone won't tell you when this happens.
            </Note>
          )}
          {kind.on && kind.repeats && (
            <Choice label="If it goes on" disabled={state.busy}>
              <Segmented<Repeats>
                label="If it goes on"
                value={kind.repeats}
                onChange={(repeats) => set(repeats === kind.repeats, { repeats })}
                options={[
                  { value: "worse", label: "Only if it gets worse" },
                  { value: "daily", label: "Once a day" },
                ]}
              />
            </Choice>
          )}
          {kind.on && (
            <Choice label="From 23:00 to 07:00" disabled={state.busy}>
              <Segmented<YesNo>
                label="From 23:00 to 07:00"
                value={kind.at_night ? "yes" : "no"}
                onChange={(v) => set((v === "yes") === kind.at_night, { at_night: v === "yes" })}
                options={[
                  { value: "no", label: "Wait until 07:00" },
                  { value: "yes", label: "Buzz anyway" },
                ]}
              />
            </Choice>
          )}
          {kind.on && (
            <p className="text-meta text-ink-2">
              {kind.can_mute ? "Mutes itself if you leave 3 in a row alone. The third one says so." : "Never mutes itself."}
            </p>
          )}
          {state.busy && (
            <p role="status" className="text-meta text-ink-2">
              Saving
            </p>
          )}
          {problem && (
            <p role="alert" className="text-meta text-warn">
              {problem}
            </p>
          )}
        </>
      )}
    </DetailPanel>
  );
}
