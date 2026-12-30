import { useState } from "react";

import type { LivePayload } from "@/api/live";

const MAP_SOURCES = ["projects", "command", "open_sessions", "held", "confirmations"];

export const lacksMap = (payload: LivePayload) => payload.degraded.some((name) => MAP_SOURCES.includes(name));

export function useWhole(read: LivePayload | null) {
  const [whole, setWhole] = useState<LivePayload | null>(null);
  const partial = !!read && lacksMap(read);
  if (read && !partial && read !== whole) setWhole(read);
  return { drawn: partial ? (whole ?? read) : read, stale: partial && whole !== null };
}
