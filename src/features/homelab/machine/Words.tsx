import { Fragment, useState } from "react";

import { Button } from "@/components/ui/button";

import type { Bit, Ref, Target } from "./model";

const NAME_CLASS =
  "inline h-auto cursor-pointer rounded-sm border-0 p-0 text-left text-[length:inherit] leading-[inherit] font-medium whitespace-normal text-ink underline decoration-muted-foreground/60 underline-offset-3 [overflow-wrap:anywhere] hover:bg-transparent hover:decoration-ink";

const takeFocus = (el: HTMLElement | null) => el?.focus();

function Name({ text, focused = false, onClick }: { text: string; focused?: boolean; onClick: () => void }) {
  return (
    <Button ref={focused ? takeFocus : undefined} variant="ghost" nativeButton={false} render={<span />} onClick={onClick} className={NAME_CLASS}>
      {text}
    </Button>
  );
}

function More({ items, as, onGo }: { items: Ref[]; as: string; onGo: (target: Target) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Name text={as} onClick={() => setOpen(true)} />;
  return items.map((ref, i) => (
    <Fragment key={ref.text}>
      {i > 0 && (i === items.length - 1 ? " and " : ", ")}
      <Name text={ref.text} focused={i === 0} onClick={() => onGo(ref.to)} />
    </Fragment>
  ));
}

export function Words({ bits, onGo }: { bits: Bit[]; onGo: (target: Target) => void }) {
  return bits.map((bit, i) => {
    if (typeof bit === "string") return <Fragment key={i}>{bit}</Fragment>;
    if ("more" in bit) return <More key={i} items={bit.more} as={bit.as} onGo={onGo} />;
    return <Name key={i} text={bit.text} onClick={() => onGo(bit.to)} />;
  });
}
