import { useEffect } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";

export interface Toast {
  text: string;
  action?: { label: string; run: () => void };
}

const PLAIN_MS = 3000;
const ACTION_MS = 10_000;

export function NotesToast({ toast, onDone }: { toast: Toast | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDone, toast.action ? ACTION_MS : PLAIN_MS);
    return () => window.clearTimeout(timer);
  }, [toast, onDone]);

  if (!toast) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 top-[calc(var(--app-offset-top,0px)+env(safe-area-inset-top)+62px)] z-(--z-toast) mx-auto flex max-w-md items-center gap-2 rounded-[10px] bg-ink px-3 py-2 text-surface shadow-floating desk:top-auto desk:bottom-6"
    >
      <span className="text-meta min-w-0 flex-1">{toast.text}</span>
      {toast.action && (
        <Button
          variant="secondary"
          size="sm"
          className="min-h-11 desk:min-h-0"
          onClick={() => {
            toast.action?.run();
            onDone();
          }}
        >
          {toast.action.label}
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        aria-label="Close message"
        className="-mr-2 size-11 flex-none text-surface hover:bg-surface/15 hover:text-surface desk:hidden"
        onClick={onDone}
      >
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}
