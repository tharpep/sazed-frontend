import { useState } from "react";

import { cn } from "@/lib/utils";

import { CardAnswer, CardFrame, CardHeader } from "./card/frame";
import { ClampedText } from "./card/marks";

interface ConfirmCardProps {
  tool: string;
  title: string;
  details: { label: string; value: string }[];
  expires_at?: string | null;
  onSend?: (text: string) => void;
}

type Answer = "yes" | "no";

export function ConfirmCard({ title, details, expires_at, onSend }: ConfirmCardProps) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const expired = Boolean(expires_at) && new Date(expires_at as string).getTime() <= Date.now();
  const disabled = answer !== null || expired || !onSend;

  function choose(value: Answer) {
    if (disabled) return;
    setAnswer(value);
    onSend?.(value);
  }

  return (
    <div role="group" aria-label="Approval needed">
      <CardFrame>
        <CardHeader>Approval needed</CardHeader>
        <CardAnswer className="mb-0">
          <ClampedText lines={3}>{title}</ClampedText>
        </CardAnswer>
        {details.length > 0 && (
          <dl className="m-0 mt-2 grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-4 gap-y-1">
            {details.map((d, i) => (
              <div key={`${d.label}-${i}`} className="contents">
                <dt title={d.label} className="line-clamp-3 [overflow-wrap:anywhere] text-card-ink-3">
                  {d.label}
                </dt>
                <dd className="m-0 min-w-0 text-card-ink-2">
                  <ClampedText lines={6}>{d.value}</ClampedText>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <div className="mt-2.5 flex gap-2">
          {(["yes", "no"] as const).map((value) => (
            <button
              key={value}
              type="button"
              disabled={disabled}
              onClick={() => choose(value)}
              className={cn(
                "min-h-11 flex-1 cursor-pointer rounded-lg border px-3.5 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-card-info-fill disabled:cursor-default",
                value === "yes" ? "border-card-ink bg-card-ink text-card-bg" : "border-card-line-2 bg-transparent text-card-ink",
                answer === value && "outline-2 outline-offset-2 outline-card-info-fill",
                disabled && answer !== value && "opacity-40"
              )}
            >
              {value === "yes" ? "Yes" : "No"}
            </button>
          ))}
        </div>
        {(answer || expired) && (
          <div className="mt-2 text-caption text-card-ink-3" role="status">
            {answer ? `You answered ${answer}.` : "Expired."}
          </div>
        )}
      </CardFrame>
    </div>
  );
}
