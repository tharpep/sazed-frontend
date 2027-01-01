import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { fetchContainer, fetchHost, fetchMap, fetchServices, fetchStorage, type ArchMap, type MapContainer } from "@/api/homelab";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";
import { useUiStore } from "@/store/uiStore";

import { buildMachine, mapped, type Box, type MachineData, type Power } from "./model";
import { forgetRefusals, press as ask, settle, useMoves } from "./moves";

const REFRESH_MS = 30_000;
const WATCH_MS = 3_000;

async function fetchUnmapped(map: ArchMap): Promise<MapContainer[]> {
  const drawn = mapped(map).map((c) => c.vmid);
  const { moves, problems } = useMoves.getState();
  const left = Object.keys({ ...moves, ...problems }).map(Number).filter((vmid) => !drawn.includes(vmid));
  const found = await Promise.all(left.map((vmid) => fetchContainer(vmid).catch(() => null)));
  return found.filter((c) => c !== null);
}

export function useMachine() {
  const [data, setData] = useState<MachineData | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [reads, setReads] = useState(0);
  const moves = useMoves((s) => s.moves);
  const problems = useMoves((s) => s.problems);
  const revealed = useUiStore((s) => s.privateRevealed);
  const asked = useRef(0);
  const applied = useRef(0);

  const load = useCallback(async () => {
    const id = ++asked.current;
    setLoading(true);
    const storage = fetchStorage().catch(() => null);
    const [services, map, host] = await Promise.allSettled([fetchServices(), fetchMap(), fetchHost()]);
    const unmapped = map.status === "fulfilled" ? await fetchUnmapped(map.value) : [];
    if (id < applied.current) return;
    applied.current = id;
    const at = Date.now();
    setLoading(false);
    setNow(at);
    setFailed(services.status === "rejected" || map.status === "rejected");
    const fresh = services.status === "fulfilled" && map.status === "fulfilled" ? { services: services.value, map: map.value, host: null, storage: null, unmapped } : null;
    useMoves.setState((was) => settle(was, fresh, at, useUiStore.getState().privateRevealed));
    if (services.status === "rejected") return;
    setData((was) => ({
      services: services.value,
      map: map.status === "fulfilled" ? map.value : (was?.map ?? null),
      host: host.status === "fulfilled" ? host.value : null,
      storage: was?.storage ?? null,
      unmapped,
    }));
    setReads((n) => n + 1);
    const disks = await storage;
    if (disks) setData((was) => was && { ...was, storage: disks });
  }, []);

  useVisiblePoll(load, Object.keys(moves).length ? WATCH_MS : REFRESH_MS);
  useEffect(() => forgetRefusals, []);

  const press = useCallback(
    async (box: Box, power: Power) => {
      await ask(box.vmid!, box.name, power);
      void load();
    },
    [load]
  );

  const machine = useMemo(
    () => data && buildMachine(data, revealed, moves, now, problems, failed),
    [data, revealed, moves, now, problems, failed]
  );

  return { machine, failed, loading, now, reads, load, press };
}
