import type { ReactNode } from "react";

import type { BuzzKind, Repeats } from "@/api/buzzes";
import { DetailPanel } from "@/components/shell/DetailPanel";
import { Note, Segmented } from "@/components/system";

import type { BuzzesState } from "./useBuzzes";

type YesNo = "yes" | "no";

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span className="text-body font-medium text-ink">{label}</span>
      {children}
    </div>
  );
}

export function KindPanel({ kind, open, state, onClose }: { kind: BuzzKind | null; open: boolean; state: BuzzesState; onClose: () => void }) {
  return (
    <DetailPanel open={open && kind !== null} title={kind?.name ?? ""} description={kind?.when} onClose={onClose}>
      {kind && (
        <>
          <Choice label="When this happens">
            <Segmented<YesNo>
              label="When this happens"
              value={kind.on ? "yes" : "no"}
              onChange={(v) => void state.change(kind.id, { on: v === "yes" })}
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
            <Choice label="If it goes on">
              <Segmented<Repeats>
                label="If it goes on"
                value={kind.repeats}
                onChange={(repeats) => void state.change(kind.id, { repeats })}
                options={[
                  { value: "worse", label: "Only if it gets worse" },
                  { value: "daily", label: "Once a day" },
                ]}
              />
            </Choice>
          )}
          {kind.on && (
            <Choice label="From 23:00 to 07:00">
              <Segmented<YesNo>
                label="From 23:00 to 07:00"
                value={kind.at_night ? "yes" : "no"}
                onChange={(v) => void state.change(kind.id, { at_night: v === "yes" })}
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
          {state.problem?.key === kind.id && (
            <p role="alert" className="text-meta text-warn">
              {state.problem.text}
            </p>
          )}
        </>
      )}
    </DetailPanel>
  );
}
