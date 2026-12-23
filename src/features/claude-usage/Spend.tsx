import type { UsageSpend } from "@/api/claudeUsage";
import { Tile } from "./Card";
import { dollars, percent } from "./format";

function share(part: number, total: number): number | null {
  return total > 0 ? part / total : null;
}

export function Spend({ spend }: { spend: UsageSpend }) {
  const subagents = spend.sources.find((s) => s.source === "subagents")?.usd ?? 0;
  const sazed = spend.sources.filter((s) => s.source.startsWith("sazed")).reduce((n, s) => n + s.usd, 0);
  const tiles = [
    { label: "Spend", value: dollars(spend.total_usd), note: `API list prices of ${spend.prices_as_of}` },
    { label: "Cost per prompt", value: dollars(spend.cost_per_prompt_usd), note: "Claude Code, subagents and side calls included" },
    { label: "Subagent share", value: percent(share(subagents, spend.total_usd), 0), note: `${dollars(subagents)} of spend` },
    { label: "Saved by caching", value: dollars(spend.cache_savings_usd), note: `Sazed itself: ${dollars(sazed)}` },
  ];
  return (
    <section aria-label="Spend" className="flex flex-col gap-1.5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <Tile key={t.label} label={t.label} value={t.value} note={t.note} />
        ))}
      </div>
      {spend.unpriced.length > 0 && (
        <p className="px-0.5 text-caption text-muted-foreground">
          Not priced: {spend.unpriced.map((u) => `${u.model} (${u.calls} calls)`).join(", ")}
        </p>
      )}
    </section>
  );
}
