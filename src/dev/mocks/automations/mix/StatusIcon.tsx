import { Check, CircleDashed, CircleMinus, CircleSlash, CircleX, LoaderCircle, ShieldQuestion } from "lucide-react";

import type { RunStatus } from "@/api/automations";

const ICON = {
  running: [LoaderCircle, "animate-spin text-primary motion-reduce:animate-none"],
  success: [Check, "text-muted-foreground"],
  skipped: [CircleMinus, "text-muted-foreground"],
  needs_approval: [ShieldQuestion, "text-warn"],
  error: [CircleX, "text-err"],
  missed: [CircleSlash, "text-muted-foreground"],
} as const;

export function StatusIcon({ status }: { status: RunStatus | null | undefined }) {
  const [Icon, tone] = status ? ICON[status] : ([CircleDashed, "text-muted-foreground"] as const);
  return <Icon className={`size-4 shrink-0 ${tone}`} aria-hidden="true" />;
}
