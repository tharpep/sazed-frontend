import { useSessionDetail } from "@/features/home/sessionDetail";
import { secondsBetween, span } from "@/features/live/format";
import { HowItWent } from "@/features/steps/HowItWent";
import { fromSession } from "@/features/steps/model";

export function SessionWent({ sessionId }: { sessionId: string }) {
  const { detail } = useSessionDetail(sessionId);
  const main = detail?.agents.find((a) => a.agent_id === null);
  const steps = main ? fromSession(main.steps, false) : [];
  if (!detail || steps.length === 0) return null;
  const last = steps[steps.length - 1].at;
  const took = last ? span(secondsBetween(detail.started_at, Date.parse(last))) : "";
  return <HowItWent run={{ steps, state: "done" }} took={took} />;
}
