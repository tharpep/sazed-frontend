import { useState } from "react";

import { ListSection } from "@/components/system";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NEEDS, QUIET_RUN, RUNNING, type Item } from "./data";
import { Head, PhoneScreen, TODAY_TABS, TodayHeader } from "./parts";

const BRIEF_ITEMS = 5;

const RUN_BRIEF: Item = {
  ...QUIET_RUN,
  brief: `${RUNNING.length} are running; ${QUIET_RUN.title} has been quiet for 12 minutes.`,
  act: "Check on it",
};

export function BriefPhone() {
  const [cleared, setCleared] = useState<string[]>([]);
  const needs = NEEDS.filter((n) => !cleared.includes(n.id));
  const items = [...needs, RUN_BRIEF].slice(0, BRIEF_ITEMS);
  const first = needs[0];

  return (
    <PhoneScreen header={<TodayHeader />} tabs={TODAY_TABS} homeCount={needs.length} className="gap-3 py-3">
      <p className="truncate text-title text-ink">
        <span className="font-medium">{RUNNING.length} things in progress</span> and{" "}
        <span className="font-medium text-warn">{needs.length} that need you</span>
      </p>

      <section className="flex flex-col gap-1">
        <Head title="Brief" />
        <ListSection>
          {items.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              className="h-auto min-h-14 w-full justify-start rounded-none px-3 py-2 text-left font-normal whitespace-normal"
            >
              <span className="line-clamp-2 text-body text-ink-2">
                <Badge variant="tag" className="mr-1.5 align-[1px]">
                  {item.project}
                </Badge>
                {item.brief} <span className="font-medium text-ink">{item.act}.</span>
              </span>
            </Button>
          ))}
        </ListSection>
      </section>

      {first && (
        <section className="flex flex-col gap-1">
          <Head title="Up first" />
          <article className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3">
            <div className="flex items-center gap-2">
              <Badge variant="tag">{first.project}</Badge>
              <span className="truncate text-caption text-muted">
                {first.state} · {first.meta} ago
              </span>
            </div>
            <h2 className="line-clamp-2 text-body font-medium text-ink">{first.title}</h2>
            <p className="line-clamp-3 text-meta text-ink-2">{first.body[0]}</p>
            <div className="flex gap-2">
              <Button variant="outline" className="h-11 flex-1">
                Not now
              </Button>
              <Button className="h-11 flex-1" onClick={() => setCleared((c) => [...c, first.id])}>
                {first.act}
              </Button>
            </div>
          </article>
        </section>
      )}
    </PhoneScreen>
  );
}
