import { useCallback, useMemo, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import { fetchHost, fetchMap, fetchServices, fetchStorage, restartContainer, startContainer } from "@/api/homelab";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";
import { useUiStore } from "@/store/uiStore";

import { buildMachine, isBack, type Box, type MachineData, type Power } from "./model";

const REFRESH_MS = 30_000;
const WATCH_MS = 3_000;
const GIVE_UP_MS = 180_000;

interface Move {
  askedAt: number;
  power: Power;
}

const VERB: Record<Power, string> = { restart: "restart", start: "start" };

function refusal(err: unknown, box: Box, power: Power): string {
  const why = err instanceof ApiError && err.status === 403 ? "The server doesn't allow it." : "Proxmox didn't take the request.";
  return `Couldn't ${VERB[power]} ${box.name}. ${why}`;
}

export function useMachine() {
  const [data, setData] = useState<MachineData | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [moves, setMoves] = useState<Record<number, Move>>({});
  const [problems, setProblems] = useState<Record<number, string>>({});
  const [reads, setReads] = useState(0);
  const revealed = useUiStore((s) => s.privateRevealed);
  const asked = useRef(0);
  const applied = useRef(0);

  const load = useCallback(async () => {
    const id = ++asked.current;
    setLoading(true);
    const storage = fetchStorage().catch(() => null);
    const [services, map, host] = await Promise.allSettled([fetchServices(), fetchMap(), fetchHost()]);
    if (id < applied.current) return;
    applied.current = id;
    const at = Date.now();
    setLoading(false);
    setNow(at);
    setFailed(services.status === "rejected" || map.status === "rejected");
    if (services.status === "rejected") return;
    setData((was) => ({
      services: services.value,
      map: map.status === "fulfilled" ? map.value : (was?.map ?? null),
      host: host.status === "fulfilled" ? host.value : null,
      storage: was?.storage ?? null,
    }));
    setReads((n) => n + 1);
    const disks = await storage;
    if (disks) setData((was) => was && { ...was, storage: disks });
  }, []);

  useVisiblePoll(load, Object.keys(moves).length ? WATCH_MS : REFRESH_MS);

  const settled = data
    ? Object.entries(moves).filter(([vmid, m]) => isBack(data, Number(vmid), m.askedAt, now) || now - m.askedAt > GIVE_UP_MS)
    : [];
  if (data && settled.length) {
    setMoves((was) => Object.fromEntries(Object.entries(was).filter(([vmid]) => !settled.some(([done]) => done === vmid))));
    const late = settled.filter(([vmid, m]) => !isBack(data, Number(vmid), m.askedAt, now));
    if (late.length) setProblems((was) => ({ ...was, ...Object.fromEntries(late.map(([vmid]) => [vmid, "It hasn't come back after 3 minutes."])) }));
  }

  const press = useCallback(
    async (box: Box, power: Power) => {
      const vmid = box.vmid!;
      setProblems(({ [vmid]: _, ...rest }) => rest);
      setMoves((was) => ({ ...was, [vmid]: { askedAt: Date.now(), power } }));
      try {
        await (power === "start" ? startContainer(vmid) : restartContainer(vmid));
        void load();
      } catch (err) {
        setMoves(({ [vmid]: _, ...rest }) => rest);
        setProblems((was) => ({ ...was, [vmid]: refusal(err, box, power) }));
      }
    },
    [load]
  );

  const forget = useCallback(() => setProblems({}), []);

  const moving = useMemo(() => new Map(Object.entries(moves).map(([vmid, m]) => [Number(vmid), m.power])), [moves]);
  const machine = useMemo(() => data && buildMachine(data, revealed, moving, now), [data, revealed, moving, now]);

  return { machine, failed, loading, now, reads, problems, load, press, forget };
}
