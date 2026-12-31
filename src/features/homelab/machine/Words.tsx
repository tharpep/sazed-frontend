import { Fragment, useState } from "react";

import { Button } from "@/components/ui/button";

import type { Bit, Item, Target } from "./model";

const NAME_CLASS =
  "inline h-auto cursor-pointer rounded-sm border-0 p-0 text-left text-[length:inherit] leading-[inherit] font-medium whitespace-normal text-ink underline decoration-muted-foreground/60 underline-offset-3 [overflow-wrap:anywhere] hover:bg-transparent hover:decoration-ink";

function Name({ text, onClick }: { text: string; onClick: () => void }) {
  return (
    <Button variant="ghost" nativeButton={false} render={<span />} onClick={onClick} className={NAME_CLASS}>
      {text}
    </Button>
  );
}

function More({ items, onGo }: { items: Item[]; onGo: (target: Target) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Name text={`${items.length} more`} onClick={() => setOpen(true)} />;
  return items.map((s, i) => (
    <Fragment key={s.id}>
      {i > 0 && (i === items.length - 1 ? " and " : ", ")}
      <Name text={s.name} onClick={() => onGo({ kind: "service", id: s.id })} />
    </Fragment>
  ));
}

export function Words({ bits, onGo }: { bits: Bit[]; onGo: (target: Target) => void }) {
  return bits.map((bit, i) => {
    if (typeof bit === "string") return <Fragment key={i}>{bit}</Fragment>;
    if ("more" in bit) return <More key={i} items={bit.more} onGo={onGo} />;
    return <Name key={i} text={bit.text} onClick={() => onGo(bit.to)} />;
  });
}
