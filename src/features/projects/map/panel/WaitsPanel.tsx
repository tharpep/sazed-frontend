import type { ProjectMap } from "@/api/projectMap";

import { splitWaits } from "../../waits";
import type { Target } from "../usePanelTrail";
import { Section, WaitRows } from "./rows";

export function WaitsPanel({ data, onGo }: { data: ProjectMap; onGo: (target: Target) => void }) {
  const { waits, plans } = splitWaits(data.waits);
  return (
    <>
      {waits.length > 0 && <WaitRows data={data} waits={waits} onGo={onGo} />}
      {plans.length > 0 && (
        <Section title="Plans to read">
          <WaitRows data={data} waits={plans} onGo={onGo} />
        </Section>
      )}
      {waits.length + plans.length === 0 && <p className="text-body text-ink-2">Nothing waits for you.</p>}
    </>
  );
}
