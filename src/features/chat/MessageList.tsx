import { Fragment, useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";

import { Separator } from "@/components/ui/separator";
import { useChatStore } from "@/store/chatStore";
import { MessageBlock } from "@/features/chat/MessageBlock";
import { pendingApproval } from "@/features/chat/tasks";

function EarlierDivider() {
  return (
    <div data-slot="earlier-divider" className="flex items-center gap-3 text-caption text-muted-foreground">
      <Separator className="flex-1" />
      <span>Earlier</span>
      <Separator className="flex-1" />
    </div>
  );
}

export function MessageList() {
  const messages = useChatStore((s) => s.messages);
  const earlierCount = useChatStore((s) => s.earlierCount);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const sessionId = useChatStore((s) => s.sessionId);
  const areaRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const prevStreamingRef = useRef(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const rafId = useRef(0);
  // An older or answered approval stays inert: a plain "yes" confirms whatever is pending now.
  const liveConfirm = pendingApproval(messages)?.props;

  useEffect(() => () => {
    if (rafId.current) cancelAnimationFrame(rafId.current);
  }, []);

  function isNearBottom() {
    const el = areaRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 100;
  }

  function handleScroll() {
    if (rafId.current) return;
    rafId.current = requestAnimationFrame(() => {
      rafId.current = 0;
      const next = !isNearBottom();
      setShowScrollBtn((prev) => (prev === next ? prev : next));
    });
  }

  function scrollToBottom(smooth = false) {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "instant" });
  }

  useEffect(() => {
    const justStartedStreaming = isStreaming && !prevStreamingRef.current;
    prevStreamingRef.current = isStreaming;

    const nearBottom = isNearBottom();
    if (justStartedStreaming || nearBottom) {
      scrollToBottom();
    }
    setShowScrollBtn(!nearBottom);
  }, [messages, isStreaming]);

  // Switching to a different conversation (via History) should land on its
  // most recent turn, not wherever the scroll container happened to be.
  useEffect(() => {
    scrollToBottom();
  }, [sessionId]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div ref={areaRef} onScroll={handleScroll} className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pt-6 pb-[calc(0.5rem+var(--capture-space,1rem))]">
          {messages.map((msg, i) => (
            <Fragment key={i}>
              {earlierCount > 0 && i === earlierCount && <EarlierDivider />}
              <MessageBlock
                message={msg}
                index={i}
                earlier={i < earlierCount}
                isLastStreaming={isStreaming && i === messages.length - 1}
                liveConfirm={i === messages.length - 1 && i >= earlierCount ? liveConfirm : undefined}
              />
            </Fragment>
          ))}
          {earlierCount > 0 && earlierCount === messages.length && <EarlierDivider />}
          <div ref={bottomRef} />
        </div>
      </div>
      {showScrollBtn && (
        <button
          type="button"
          onClick={() => scrollToBottom(true)}
          aria-label="Scroll to bottom"
          className="absolute bottom-4 left-1/2 flex size-8 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-bg text-muted-foreground shadow-floating transition-colors hover:text-ink"
        >
          <ArrowDown className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
