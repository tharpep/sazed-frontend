import { Fragment, useEffect, useRef, useState, type Ref } from "react";

import { Button } from "@/components/ui/button";

import type { Bit, Ref as Place, Target } from "./model";

const NAME_CLASS =
  "inline h-auto cursor-pointer rounded-sm border-0 p-0 text-left text-[length:inherit] leading-[inherit] font-medium whitespace-normal text-ink underline decoration-muted-foreground/60 underline-offset-3 [overflow-wrap:anywhere] hover:bg-transparent hover:decoration-ink";

function Name({ text, ref, onClick }: { text: string; ref?: Ref<HTMLButtonElement>; onClick: () => void }) {
  return (
    <Button ref={ref} variant="ghost" nativeButton={false} render={<span />} onClick={onClick} className={NAME_CLASS}>
      {text}
    </Button>
  );
}

function More({ items, as, onGo }: { items: Place[]; as: string; onGo: (target: Target) => void }) {
  const [open, setOpen] = useState(false);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) first.current?.focus();
  }, [open]);
  if (!open) return <Name text={as} onClick={() => setOpen(true)} />;
  return items.map((place, i) => (
    <Fragment key={place.text}>
      {i > 0 && (i === items.length - 1 ? " and " : ", ")}
      <Name text={place.text} ref={i === 0 ? first : undefined} onClick={() => onGo(place.to)} />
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
