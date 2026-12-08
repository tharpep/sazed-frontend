import { useEffect, useState } from "react";

import { getActivitySummary } from "@/api/activity";
import { getCommand } from "@/api/command";
import { buildBrief } from "@/features/home/brief";
import { askTotal } from "@/features/home/phoneBrief";

const POLL_MS = 60_000;

export function useWaitingCount(): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const tick = async () => {
      const [summary, command] = await Promise.allSettled([getActivitySummary(), getCommand()]);
      if (command.status !== "fulfilled") return;
      const pending = summary.status === "fulfilled" ? summary.value.now.approvals_pending : 0;
      setCount(askTotal(buildBrief(command.value, [], 0), pending));
    };
    tick();
    const id = setInterval(() => !document.hidden && tick(), POLL_MS);
    const onVisible = () => !document.hidden && tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return count;
}
