import type { ReactNode } from "react";

import { SectionHead } from "@/components/system";

interface SectionProps {
  title: string;
  count?: number;
  aside?: ReactNode;
  children: ReactNode;
}

export function Section({ title, count, aside, children }: SectionProps) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <SectionHead title={title} count={count} />
        {aside && <span className="text-caption text-muted-foreground">{aside}</span>}
      </div>
      {children}
    </section>
  );
}
