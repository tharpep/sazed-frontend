import { useEffect, useRef, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { WidgetRenderer } from "@/widgets/WidgetRenderer";
import type { Exchange } from "./turns";
import type { Phase } from "./useVoice";

const md = {
  p: ({ children }: { children?: ReactNode }) => <p className="mb-3 last:mb-0">{children}</p>,
  ul: ({ children }: { children?: ReactNode }) => <ul className="mb-3 list-disc space-y-1 pl-6 last:mb-0">{children}</ul>,
  ol: ({ children }: { children?: ReactNode }) => <ol className="mb-3 list-decimal space-y-1 pl-6 last:mb-0">{children}</ol>,
  strong: ({ children }: { children?: ReactNode }) => <strong className="font-semibold text-ink">{children}</strong>,
  a: ({ children }: { children?: ReactNode }) => <span className="text-primary">{children}</span>,
  code: ({ children }: { children?: ReactNode }) => <code className="font-mono">{children}</code>,
};

const CUT_LABEL = { spoke: "Sazed, cut off when you spoke", stopped: "Sazed, stopped" } as const;

function timeOf(at: number | null): string {
  return at === null ? "" : `, ${new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

function Caret() {
  return <span className="ml-1 inline-block h-[1em] w-[2px] align-[-0.15em] bg-primary motion-safe:animate-pulse" aria-hidden="true" />;
}

function Answer({ exchange, latest, live, big, onSend }: { exchange: Exchange; latest: boolean; live: boolean; big: boolean; onSend?: (text: string) => void }) {
  const waiting = live && !exchange.answer && !exchange.uiBlocks.length;
  if (!exchange.answer && !exchange.uiBlocks.length && !exchange.error && !waiting) return null;
  const label = exchange.cut ? CUT_LABEL[exchange.cut] : "Sazed";
  return (
    <div className={cn("min-w-0", (!latest || exchange.cut) && "opacity-60")} data-turn="sazed">
      <div className="text-muted-foreground text-body">
        {label}
      </div>
      {latest && exchange.tools.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {exchange.tools.map((t, i) => (
            <span
              key={`${t.name}-${i}`}
              className={cn("inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 text-body text-muted-foreground", t.status === "error" && "text-err")}
            >
              {t.done ? <Check className="size-3.5" /> : <Loader2 className="size-3.5 motion-safe:animate-spin" />}
              {t.label}
            </span>
          ))}
        </div>
      )}
      {exchange.uiBlocks.map((b, i) => (
        <div key={i} className="mt-2">
          <WidgetRenderer name={b.component} props={b.props} onSend={onSend} />
        </div>
      ))}
      {exchange.answer && (
        <div
          className={cn("mt-0.5", latest && big ? "text-d-far" : latest ? "text-d-answer" : "text-d-row", latest ? "text-ink" : "text-ink-2", live && "[&>p:last-of-type]:inline")}
        >
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={md}>
            {exchange.answer}
          </ReactMarkdown>
          {live && exchange.answer && <Caret />}
        </div>
      )}
      {waiting && (
        <p className="mt-0.5 text-muted-foreground motion-safe:animate-pulse text-d-row">
          Thinking…
        </p>
      )}
      {exchange.error && (
        <p className="mt-0.5 text-err text-d-row">
          Couldn't reach Sazed: {exchange.error}
        </p>
      )}
    </div>
  );
}

/** The Display's conversation: the last few turns, newest at the bottom, older ones fading out at
 * the top. It scrolls back by touch and follows the newest words as they arrive. */
export function Thread({
  exchanges,
  phase,
  big,
  onSend,
  className,
}: {
  exchanges: Exchange[];
  phase: Phase;
  big: boolean;
  onSend?: (text: string) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const last = exchanges[exchanges.length - 1];
  useEffect(() => {
    following.current = true;
  }, [exchanges.length]);
  useEffect(() => {
    const el = box.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [exchanges.length, last?.answer, last?.tools.length, last?.uiBlocks.length, phase]);

  const live = phase === "thinking" || phase === "speaking";
  return (
    <div
      ref={box}
      data-thread
      aria-label="Conversation"
      onScroll={(e) => {
        const el = e.currentTarget;
        following.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
      }}
      className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]", className)}
      style={{ maskImage: "linear-gradient(to bottom, transparent, black 56px)" }}
    >
      <div className="flex min-h-full flex-col justify-end gap-5 pt-10">
        {exchanges.map((e, i) => {
          const latest = i === exchanges.length - 1;
          return (
            <div key={`${e.at}-${e.question}`} className="flex flex-col gap-5">
              <div className={cn("min-w-0", !latest && "opacity-60")} data-turn="you">
                <div className="text-muted-foreground text-body">
                  You{latest ? "" : timeOf(e.at)}
                </div>
                <p className={cn("mt-0.5 line-clamp-4 text-d-row", latest ? "text-ink" : "text-ink-2")}>
                  {e.question}
                </p>
              </div>
              <Answer exchange={e} latest={latest} live={latest && live} big={big} onSend={latest && phase === "idle" ? onSend : undefined} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
