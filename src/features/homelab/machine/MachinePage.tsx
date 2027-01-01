import { useEffect } from "react";

import { EmptyState } from "@/components/system";
import { Button } from "@/components/ui/button";
import { ago } from "@/features/automations/format";
import { usePanelTrail } from "@/features/projects/map/usePanelTrail";
import { cn } from "@/lib/utils";
import { withoutEntry } from "@/nav/history";
import { useNavStore } from "@/store/navStore";

import { MachineMap, FRAME_CLASS, GRID_CLASS, LAYOUT_CLASS } from "./MachineMap";
import { MachinePanel } from "./MachinePanel";
import { boxOf, checkedWords, headline, type Target } from "./model";
import { forget } from "./moves";
import { useMachine } from "./useMachine";
import { Words } from "./Words";

const BLANKS = ["col-span-2", ...Array.from({ length: 10 }, () => ""), "order-first col-span-full @min-[701px]:order-none"];

function Blank() {
  return (
    <div aria-hidden="true" className={LAYOUT_CLASS}>
      <div className="h-[70px] @min-[701px]:h-auto" />
      <div className={FRAME_CLASS}>
        <div className="h-[62px] desk:h-11" />
        <div className={GRID_CLASS}>
          {BLANKS.map((span, i) => (
            <div key={i} className={cn("rounded-[10px] bg-raised", span)} />
          ))}
        </div>
      </div>
      <div />
    </div>
  );
}

export function MachinePage({ onList }: { onList: () => void }) {
  const { machine, failed, loading, now, reads, load, press } = useMachine();
  const { trail, opener, open, push, back, close } = usePanelTrail<Target>();
  const asked = useNavStore((s) => s.open["system:homelab"]);
  const buzzed = asked?.kind === "service" ? asked.id : null;

  useEffect(() => {
    if (!buzzed) return;
    queueMicrotask(() => {
      const nav = useNavStore.getState();
      withoutEntry(() => nav.closeItem("service"));
      nav.setPanel([buzzed === "proxmox" ? "machine" : `service:${buzzed}`]);
    });
  }, [buzzed]);

  const checked = machine && checkedWords(machine);
  const empty = !!machine && machine.boxes.length === 0;
  const shut = () => {
    const vmid = machine && boxOf(machine, trail[trail.length - 1] ?? null)?.vmid;
    if (vmid) forget(vmid);
    close();
  };
  const again = (
    <Button variant="outline" disabled={loading} onClick={() => void load()} className="h-11 desk:h-8">
      {loading ? "Trying…" : "Try again"}
    </Button>
  );

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="@container flex w-full flex-col gap-3 px-4 pt-3 pb-[calc(1rem+var(--view-strip-space,0px)+var(--capture-space,0px))] desk:gap-2 desk:px-6 desk:pt-4">
        <header className="flex min-h-11 items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-title font-medium text-ink [overflow-wrap:anywhere] desk:text-heading desk:font-semibold desk:tracking-tight">
              {machine && !empty && <Words bits={headline(machine, now, machine.stale || failed)} onGo={open} />}
              {empty && "Nothing is listed yet"}
              {!machine && (failed ? "Couldn't load the machine" : "Checking the machine…")}
            </h2>
            {checked && !failed && !empty && <p className={cn("text-meta", checked.warn ? "text-warn" : "text-muted-foreground")}>{checked.text}</p>}
            {!machine && !failed && <p className="h-[18px]" />}
            {machine && failed && (
              <p role="status" className="text-meta text-warn">
                Couldn't refresh. This is how it stood {machine.readAt ? ago(machine.readAt) : "earlier"}.
              </p>
            )}
          </div>
          {machine && failed && again}
          <Button variant="ghost" onClick={onList} className="-mr-2 h-11 shrink-0 px-2 text-meta font-normal desk:mr-0 desk:h-8">
            As a list
          </Button>
        </header>
        {!machine && failed && (
          <div className="flex flex-col items-start gap-3">
            <p className="text-body text-ink-2">The gateway didn't answer, so nothing here is known yet.</p>
            {again}
          </div>
        )}
        {!machine && !failed && <Blank />}
        {empty && <EmptyState title="No services">Services show here once the gateway's list has them.</EmptyState>}
        {machine && !empty && <MachineMap machine={machine} selected={trail[trail.length - 1] ?? null} onOpen={open} />}
      </div>
      <MachinePanel
        machine={machine}
        now={now}
        reads={reads}
        trail={trail}
        opener={opener}
        onGo={push}
        onBack={back}
        onClose={shut}
        onPress={(box, power) => void press(box, power)}
        onSaved={() => void load()}
      />
    </div>
  );
}
