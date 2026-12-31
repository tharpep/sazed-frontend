import { useEffect, useState } from "react";

import { fetchContainer, fetchService } from "@/api/homelab";

import { momentsOf, type Moment } from "./model";

interface Told {
  key: string;
  moments: Moment[];
  missing: boolean;
}

export function useMoments(ids: string[], vmid: number | null, boxName: string, reads: number): Told | null {
  const key = `${ids.join(",")}:${vmid}`;
  const [told, setTold] = useState<Told | null>(null);

  useEffect(() => {
    let live = true;
    const list = key.slice(0, key.lastIndexOf(":"));
    const services = Promise.allSettled(list ? list.split(",").map(fetchService) : []);
    const container = vmid === null ? Promise.resolve(null) : fetchContainer(vmid).catch(() => null);
    void Promise.all([services, container]).then(([found, c]) => {
      if (!live) return;
      const details = found.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      const missing = details.length < found.length || details.some((d) => d.events === null) || (vmid !== null && !c);
      setTold({ key, moments: momentsOf(details, c?.recent_lifecycle ?? [], boxName), missing });
    });
    return () => {
      live = false;
    };
  }, [key, vmid, boxName, reads]);

  return told?.key === key ? told : null;
}
