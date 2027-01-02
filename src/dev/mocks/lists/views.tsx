import { useState } from "react";
import { ImageOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { best, dayWords, inShort, isOut, kept, say, spreadable, standing, type Fact, type Item, type List } from "./model";

export interface ViewProps {
  list: List;
  items: Item[];
  onOpen: (item: Item) => void;
  onStage: (item: Item, stage: number) => void;
}

const PRESS = "text-left transition-colors hover:bg-raised/60 focus-visible:-outline-offset-2";

export function Picture({ item, className }: { item: Item; className?: string }) {
  return item.picture ? (
    <img src={item.picture} alt="" className={cn("object-cover", className)} />
  ) : (
    <span className={cn("flex items-center justify-center bg-raised text-muted-foreground", className)}>
      <ImageOff className="size-4" aria-hidden="true" />
    </span>
  );
}

const BLOCKED = "The page wouldn't open for Sazed";

export function shortFacts(list: List, item: Item, skip?: string): string {
  return kept(list)
    .flatMap((f) => (f.key !== skip && item.facts[f.key] ? [inShort(f, item.facts[f.key].value)] : []))
    .slice(0, 4)
    .join(" · ");
}

function Card({ list, item, onOpen }: { list: List; item: Item; onOpen: () => void }) {
  const [lead] = kept(list);
  const main = lead && item.facts[lead.key];
  return (
    <Button
      variant="ghost"
      onClick={onOpen}
      className={cn("h-auto w-full items-stretch justify-start gap-0 overflow-hidden rounded-lg border border-line bg-surface p-0 font-normal whitespace-normal desk:flex-col", PRESS)}
    >
      <Picture item={item} className="w-28 shrink-0 self-stretch desk:h-36 desk:w-full" />
      <span className="flex min-w-0 flex-1 flex-col gap-1 p-3">
        <span className="line-clamp-2 text-body font-medium text-ink">{item.title}</span>
        {main && <span className="text-title font-medium text-ink tabular-nums">{say(lead, main.value)}</span>}
        <span className={cn("text-meta", item.blocked ? "text-warn" : "text-ink-2")}>{item.blocked ? BLOCKED : shortFacts(list, item, lead?.key)}</span>
        {item.stage > 0 && !isOut(list, item) && (
          <Badge variant="tag" className="mt-1">
            {list.stages[item.stage].name}
          </Badge>
        )}
      </span>
    </Button>
  );
}

export function Cards({ list, items, onOpen }: ViewProps) {
  return (
    <ul className="grid gap-3 desk:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))]">
      {items.map((item) => (
        <li key={item.id} className="flex">
          <Card list={list} item={item} onOpen={() => onOpen(item)} />
        </li>
      ))}
    </ul>
  );
}

export function Ticks({ list, items, onOpen, onStage }: ViewProps) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
      {items.map((item) => {
        const words = cn("min-w-0 flex-1 text-body [overflow-wrap:anywhere]", isOut(list, item) ? "text-muted-foreground line-through" : "text-ink");
        const box = <Checkbox checked={isOut(list, item)} aria-label={item.url ? item.title : undefined} onCheckedChange={(on) => onStage(item, on ? 1 : 0)} />;
        return (
          <li key={item.id} className="flex min-h-12 items-center px-3 desk:min-h-10">
            {item.url ? (
              <>
                <label className="flex min-w-11 items-center self-stretch desk:min-w-7">{box}</label>
                <Button variant="ghost" onClick={() => onOpen(item)} className="h-auto min-h-11 min-w-0 flex-1 justify-between gap-3 px-1 py-2 font-normal whitespace-normal desk:min-h-0">
                  <span className={cn(words, "text-left")}>{item.title}</span>
                  <span className="text-meta text-muted-foreground">{shortFacts(list, item)}</span>
                </Button>
              </>
            ) : (
              <label className="flex flex-1 items-center gap-3 self-stretch py-2">
                {box}
                <span className={words}>{item.title}</span>
              </label>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Compare({ list, items, onOpen }: ViewProps) {
  const facts = kept(list).filter((f) => items.some((i) => i.facts[f.key]));
  const shown = items.filter((i) => !i.blocked);
  const left = "sticky left-0 z-10 w-24 min-w-24 border-r border-line bg-surface px-3 text-left align-top text-meta font-normal text-muted-foreground desk:w-36 desk:min-w-36";
  return (
    <div role="region" aria-label={`${list.name}, side by side`} className="max-w-full self-start overflow-hidden rounded-lg border border-line bg-surface">
      <Table className="w-auto border-separate border-spacing-0">
        <TableHeader>
          <TableRow>
            <TableCell className={left} />
            {shown.map((item) => (
              <TableHead key={item.id} scope="col" className="w-36 min-w-36 p-1 align-top font-normal desk:w-44 desk:min-w-44">
                <Button variant="ghost" onClick={() => onOpen(item)} className="h-auto w-full flex-col items-stretch justify-start gap-1.5 p-1.5 whitespace-normal">
                  <Picture item={item} className="h-20 w-full rounded-md" />
                  <span className="line-clamp-2 min-h-10 text-left text-body font-medium text-ink">{item.title}</span>
                </Button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {facts.map((fact) => {
            const top = best(list, fact);
            return (
              <TableRow key={fact.key}>
                <TableHead scope="row" className={cn(left, "border-t py-2.5")}>
                  {fact.label}
                </TableHead>
                {shown.map((item) => {
                  const has = item.facts[fact.key];
                  const wins = has && top !== undefined && has.value === top;
                  return (
                    <TableCell key={item.id} className="border-t border-line px-2.5 py-2.5 align-top">
                      {has ? (
                        <span className={cn("text-ink tabular-nums", wins && "font-medium")}>{say(fact, has.value)}</span>
                      ) : (
                        <span className="text-muted-foreground">{fact.looking ? "Looking…" : "Not said"}</span>
                      )}
                      {wins && <span className="block text-caption text-primary">{fact.better === "low" ? "Lowest" : "Highest"}</span>}
                    </TableCell>
                  );
                })}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function Axis({ label, facts, value, onPick }: { label: string; facts: Fact[]; value: string; onPick: (key: string) => void }) {
  const items = facts.map((f) => ({ value: f.key, label: f.label }));
  return (
    <span className="flex items-center gap-2 text-meta text-muted-foreground">
      {label}
      <Select items={items} value={value} onValueChange={(v) => v && onPick(v)}>
        <SelectTrigger aria-label={label} className="data-[size=default]:h-11 desk:data-[size=default]:h-8">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} className="w-auto">
          {items.map((i) => (
            <SelectItem key={i.value} value={i.value} className="min-h-11 desk:min-h-0">
              {i.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </span>
  );
}

const span = (values: number[]) => {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return { low, high, at: (v: number) => (high === low ? 0.5 : (v - low) / (high - low)) };
};

export function Spread({ list, items, onOpen }: ViewProps) {
  const facts = spreadable(list);
  const [across, setAcross] = useState(facts[0].key);
  const [up, setUp] = useState(facts[1].key);
  const x = facts.find((f) => f.key === across) ?? facts[0];
  const y = facts.find((f) => f.key === up && f !== x) ?? facts.find((f) => f !== x)!;
  const placed = items.filter((i) => i.facts[x.key] && i.facts[y.key]);
  const rest = items.filter((i) => !placed.includes(i));
  const num = (i: Item, f: Fact) => Number(i.facts[f.key].value);
  const xs = span(placed.map((i) => num(i, x)));
  const ys = span(placed.map((i) => num(i, y)));
  const crowded = placed.length > 9;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        <Axis label="Across" facts={facts.filter((f) => f !== y)} value={x.key} onPick={setAcross} />
        <Axis label="Up" facts={facts.filter((f) => f !== x)} value={y.key} onPick={setUp} />
      </div>
      <div className="relative h-96 overflow-hidden rounded-lg border border-line bg-surface desk:h-[28rem]">
        <span className="absolute top-2 left-3 text-caption text-muted-foreground">{say(y, ys.high)}</span>
        <span className="absolute bottom-7 left-3 text-caption text-muted-foreground">{say(y, ys.low)}</span>
        <span className="absolute bottom-2 left-3 text-caption text-muted-foreground">{say(x, xs.low)}</span>
        <span className="absolute right-3 bottom-2 text-caption text-muted-foreground">{say(x, xs.high)}</span>
        <span className="absolute inset-x-3 bottom-12 border-t border-line" />
        <div className="absolute top-10 right-16 bottom-24 left-16 desk:right-24 desk:left-24">
          {placed.map((item) => (
            <Button
              key={item.id}
              variant="ghost"
              onClick={() => onOpen(item)}
              aria-label={`${item.title}: ${say(x, num(item, x))}, ${say(y, num(item, y))}`}
              style={{ left: `${xs.at(num(item, x)) * 100}%`, bottom: `${ys.at(num(item, y)) * 100}%` }}
              className="absolute h-auto w-24 desk:w-36 -translate-x-1/2 translate-y-1/2 flex-col gap-0.5 p-1 font-normal hover:z-10 focus-visible:z-10"
            >
              <Picture item={item} className={cn("rounded-md border border-line", crowded ? "size-9" : "h-11 w-16 desk:h-14 desk:w-20")} />
              {!crowded && <span className="line-clamp-2 w-full rounded-sm bg-surface/85 text-center text-caption whitespace-normal text-ink">{item.title}</span>}
            </Button>
          ))}
        </div>
      </div>
      {rest.length > 0 && (
        <p className="text-meta text-muted-foreground">
          Not placed: {rest.map((i) => i.title).join(", ")}. {rest.length === 1 ? "Its page doesn't" : "Their pages don't"} give both.
        </p>
      )}
    </div>
  );
}

export function Days({ list, items, onOpen }: ViewProps) {
  const fact = kept(list).find((f) => f.kind === "date")!;
  const dated = items.filter((i) => i.facts[fact.key]).sort((a, b) => String(a.facts[fact.key].value).localeCompare(String(b.facts[fact.key].value)));
  const days = [...new Set(dated.map((i) => String(i.facts[fact.key].value)))];
  const undated = items.filter((i) => !i.facts[fact.key]);
  const groups: [string, Item[]][] = [...days.map((d): [string, Item[]] => [dayWords(d), dated.filter((i) => i.facts[fact.key].value === d)]), ...(undated.length ? [["No day given", undated] as [string, Item[]]] : [])];
  return (
    <div className="flex flex-col gap-4">
      {groups.map(([name, rows]) => (
        <section key={name} className="grid gap-2 desk:grid-cols-[8rem_minmax(0,1fr)]">
          <h2 className="pt-2 text-body font-medium text-ink">{name}</h2>
          <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
            {rows.map((item) => (
              <li key={item.id}>
                <Button variant="ghost" onClick={() => onOpen(item)} className={cn("h-auto w-full justify-start gap-3 rounded-none p-2 font-normal whitespace-normal", PRESS)}>
                  <Picture item={item} className="h-12 w-16 shrink-0 rounded-md" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-body font-medium text-ink">{item.title}</span>
                    <span className="text-meta text-ink-2">{item.blocked ? BLOCKED : shortFacts(list, item, fact.key)}</span>
                  </span>
                  {item.stage > 0 && !isOut(list, item) && <Badge variant="tag">{list.stages[item.stage].name}</Badge>}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export const VIEWS = { ticks: Ticks, cards: Cards, compare: Compare, spread: Spread, days: Days };
export const shownIn = (view: keyof typeof VIEWS, list: List) => (view === "ticks" ? [...standing(list), ...list.items.filter((i) => isOut(list, i))] : standing(list));
