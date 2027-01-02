import { useState } from "react";
import { Check, ChevronDown, ImageOff } from "lucide-react";

import type { Fact, Item, List } from "@/api/lists";
import { attachmentUrl } from "@/api/notes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { best, dayWords, inShort, isBlocked, isMany, isOut, isPending, isReading, kept, say, spreadable, stands, ticks, titleOf } from "./model";

export interface ViewProps {
  list: List;
  items: Item[];
  onOpen: (item: Item) => void;
  onStep: (item: Item, step: number) => void;
}

const PRESS = "text-left transition-colors hover:bg-raised/60 focus-visible:-outline-offset-2";
const MENU_ROW = "min-h-11 desk:min-h-8";

export function Picture({ item, className, wide = false }: { item: { picture: string | null }; className?: string; wide?: boolean }) {
  return item.picture ? (
    <img src={attachmentUrl(item.picture, wide ? 1080 : 180)} alt="" loading="lazy" className={cn("object-cover", className)} />
  ) : (
    <span className={cn("flex items-center justify-center bg-raised text-muted-foreground", className)}>
      <ImageOff className="size-4" aria-hidden="true" />
    </span>
  );
}

const BLOCKED = "Sazed couldn't open its page";
const FACTS_SHOWN = 4;
const names = (items: Item[]) => items.map((i) => titleOf(i)).join(", ");

export function shortFacts(list: List, item: Item, skip?: string): string {
  return kept(list)
    .flatMap((f) => (f.key !== skip && item.facts[f.key] ? [inShort(f, item.facts[f.key].value)] : []))
    .slice(0, FACTS_SHOWN)
    .join(" · ");
}

function sameFacts(list: List, item: Item): string {
  return kept(list)
    .slice(1, FACTS_SHOWN + 1)
    .flatMap((f) => (item.facts[f.key] ? [inShort(f, item.facts[f.key].value)] : item.looking.includes(f.key) ? [] : [`${f.label} not said`]))
    .join(" · ");
}

export function aboutItem(list: List, item: Item, skip?: string): string {
  return shortFacts(list, item, skip) || (isBlocked(item) ? BLOCKED : isReading(item) ? "Reading the page…" : "");
}

const stoodAt = (list: List, item: Item) => item.step > 0 && !isOut(list, item) && <Badge variant="tag">{stands(list, item)}</Badge>;

function Card({ list, item, small, onOpen }: { list: List; item: Item; small: boolean; onOpen: () => void }) {
  const [lead] = kept(list);
  const main = lead && item.facts[lead.key];
  const read = Object.keys(item.facts).length > 0;
  return (
    <Button
      variant="ghost"
      onClick={onOpen}
      className={cn("h-auto w-full items-stretch justify-start gap-0 overflow-hidden rounded-lg border border-line bg-surface p-0 font-normal whitespace-normal desk:flex-col", PRESS)}
    >
      <Picture item={item} wide className={cn("shrink-0 self-stretch desk:h-36 desk:w-full", small ? "w-18" : "w-28")} />
      <span className={cn("flex min-w-0 flex-1 flex-col", small ? "gap-0.5 px-3 py-2 desk:gap-1 desk:p-3" : "gap-1 p-3")}>
        <span className={cn("text-body font-medium text-ink", small ? "line-clamp-1 desk:line-clamp-2" : "line-clamp-2")}>{titleOf(item)}</span>
        {main && <span className={cn("font-medium text-ink tabular-nums", small ? "text-body desk:text-title" : "text-title")}>{say(lead, main.value)}</span>}
        <span className={cn("text-meta empty:hidden", isBlocked(item) && !read ? "text-warn" : "text-ink-2", small && "line-clamp-1 desk:line-clamp-none")}>
          {read && !isBlocked(item) ? sameFacts(list, item) : aboutItem(list, item, main && lead.key)}
        </span>
        <span className={cn("empty:hidden", small ? "phone:hidden" : "mt-1")}>{stoodAt(list, item)}</span>
      </span>
    </Button>
  );
}

export function Cards({ list, items, onOpen }: ViewProps) {
  const small = isMany(items);
  return (
    <ul className={cn("grid desk:grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] desk:gap-3", small ? "gap-2" : "gap-3")}>
      {items.map((item) => (
        <li key={item.id} className="flex">
          <Card list={list} item={item} small={small} onOpen={() => onOpen(item)} />
        </li>
      ))}
    </ul>
  );
}

export function Ticks({ list, items, onOpen, onStep }: ViewProps) {
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
      {items.map((item) => {
        const words = cn("min-w-0 flex-1 text-body [overflow-wrap:anywhere]", isOut(list, item) ? "text-muted-foreground line-through" : "text-ink");
        const box = ticks(list) && <Checkbox checked={isOut(list, item)} disabled={isPending(item)} aria-label={item.url ? titleOf(item) : undefined} onCheckedChange={(on) => onStep(item, on ? 1 : 0)} />;
        return (
          <li key={item.id} className="flex min-h-12 items-center px-3 desk:min-h-10">
            {item.url || !box ? (
              <>
                {box && <label className="flex min-w-11 items-center self-stretch desk:min-w-7">{box}</label>}
                <Button variant="ghost" onClick={() => onOpen(item)} className="h-auto min-h-11 min-w-0 flex-1 justify-between gap-3 px-1 py-2 font-normal whitespace-normal desk:min-h-0">
                  <span className={cn(words, "text-left")}>{titleOf(item)}</span>
                  <span className="text-right text-meta text-muted-foreground">{aboutItem(list, item)}</span>
                </Button>
              </>
            ) : (
              <label className="flex flex-1 items-center gap-3 self-stretch py-2">
                {box}
                <span className={words}>{titleOf(item)}</span>
              </label>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const COMPARED_FIRST = 4;
const COLUMN = "w-33 min-w-33 desk:w-44 desk:min-w-44";

function Chooser({ items, picked, onPick }: { items: Item[]; picked: Item[]; onPick: (id: string, on: boolean) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="h-11 self-start font-normal desk:h-8" />}>
        Comparing {picked.length} of {items.length}
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-80 w-72">
        {items.map((i) => {
          const on = picked.includes(i);
          return (
            <DropdownMenuCheckboxItem key={i.id} checked={on} disabled={on && picked.length === 1} closeOnClick={false} onCheckedChange={(next) => onPick(i.id, next)} className={MENU_ROW}>
              <span className="truncate">{titleOf(i)}</span>
            </DropdownMenuCheckboxItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Compare({ list, items, onOpen }: ViewProps) {
  const able = items.filter((i) => !isBlocked(i));
  const [picks, setPicks] = useState<string[] | null>(null);
  const chosen = able.filter((i) => picks?.includes(i.id));
  const shown = chosen.length ? chosen : able.slice(0, COMPARED_FIRST);
  const facts = kept(list).filter((f) => shown.some((i) => i.facts[f.key]));
  const shut = items.filter((i) => isBlocked(i));
  const left = "sticky left-0 z-10 w-20 min-w-20 border-r border-line bg-surface px-2 text-left align-top text-meta font-normal whitespace-normal text-muted-foreground desk:w-36 desk:min-w-36 desk:px-3";
  const row = (label: string, cell: (item: Item) => React.ReactNode) => (
    <TableRow key={label}>
      <TableHead scope="row" className={cn(left, "border-t py-2.5")}>
        {label}
      </TableHead>
      {shown.map((item) => (
        <TableCell key={item.id} className="border-t border-line px-2.5 py-2.5 align-top whitespace-normal">
          {cell(item)}
        </TableCell>
      ))}
    </TableRow>
  );
  return (
    <div className="flex flex-col gap-3">
      {able.length > 2 && <Chooser items={able} picked={shown} onPick={(id, on) => setPicks(shown.map((i) => i.id).filter((was) => was !== id).concat(on ? id : []))} />}
      <div role="region" aria-label={`${list.name}, side by side`} className="overflow-hidden rounded-lg border border-line bg-surface">
        <Table className="w-full border-separate border-spacing-0">
          <TableHeader>
            <TableRow>
              <TableCell className={left} />
              {shown.map((item) => (
                <TableHead key={item.id} scope="col" className={cn(COLUMN, "p-1 align-top font-normal whitespace-normal")}>
                  <Button variant="ghost" onClick={() => onOpen(item)} className="h-auto w-full flex-col items-stretch justify-start gap-1.5 p-1.5 whitespace-normal">
                    <Picture item={item} className="h-18 w-full rounded-md desk:h-28" />
                    <span className="line-clamp-2 min-h-10 text-left text-body font-medium text-ink desk:min-h-0">{titleOf(item)}</span>
                  </Button>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {facts.map((fact) => {
              const top = best(shown, fact);
              return row(fact.label, (item) => {
                const has = item.facts[fact.key];
                if (!has) return <span className="text-muted-foreground">{item.looking.includes(fact.key) ? "Looking…" : "Not said"}</span>;
                const wins = top !== undefined && has.value === top;
                return (
                  <>
                    <span className={cn("text-ink tabular-nums", wins && "font-semibold")}>{say(fact, has.value)}</span>
                    {wins && <span className="block text-caption text-ink-2">{fact.better === "low" ? "Lowest" : "Highest"}</span>}
                  </>
                );
              });
            })}
            {list.steps.length > 2 && row("Stands at", (item) => <span className={item.step ? "text-ink" : "text-muted-foreground"}>{stands(list, item)}</span>)}
          </TableBody>
        </Table>
      </div>
      {shut.length > 0 && <p className="text-meta text-muted-foreground">Left out: {names(shut)}. Sazed couldn&apos;t open {shut.length === 1 ? "its page" : "their pages"}.</p>}
    </div>
  );
}

function Axis({ label, facts, value, onPick }: { label: string; facts: Fact[]; value: string; onPick: (key: string) => void }) {
  const items = facts.map((f) => ({ value: f.key, label: f.label }));
  return (
    <span className="flex items-center gap-2 text-meta text-muted-foreground">
      {label}
      <Select items={items} value={value} onValueChange={(v) => v && onPick(v)}>
        <SelectTrigger aria-label={label} className="max-w-36 data-[size=default]:h-11 desk:data-[size=default]:h-8">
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

interface Spot {
  items: Item[];
  x: number;
  y: number;
}

const ACROSS = 5;
const UP = 6;

function spotsOf(placed: Item[], at: (item: Item) => { x: number; y: number }, join: boolean): Spot[] {
  if (!join) return placed.map((item) => ({ items: [item], ...at(item) }));
  const cells = new Map<string, Item[]>();
  for (const item of placed) {
    const { x, y } = at(item);
    const key = `${Math.round(x * ACROSS)}:${Math.round(y * UP)}`;
    cells.set(key, [...(cells.get(key) ?? []), item]);
  }
  return [...cells].map(([key, items]) => {
    const [x, y] = key.split(":").map(Number);
    return { items, x: x / ACROSS, y: y / UP };
  });
}

const SPOT = "absolute h-auto -translate-x-1/2 translate-y-1/2 flex-col gap-0.5 p-1 font-normal hover:z-10 focus-visible:z-10";

export function Spread({ list, items, onOpen }: ViewProps) {
  const facts = spreadable(list);
  const [across, setAcross] = useState(facts[0].key);
  const [up, setUp] = useState(facts[1].key);
  const x = facts.find((f) => f.key === across) ?? facts[0];
  const y = facts.find((f) => f.key === up && f !== x) ?? facts.find((f) => f !== x)!;
  const placed = items.filter((i) => i.facts[x.key] && i.facts[y.key]);
  const rest = items.filter((i) => !placed.includes(i));
  const num = (i: Item, f: Fact) => Number(i.facts[f.key].value);
  const axes = (
    <div className="flex flex-wrap gap-x-4 gap-y-2">
      <Axis label="Across" facts={facts.filter((f) => f !== y)} value={x.key} onPick={setAcross} />
      <Axis label="Up" facts={facts.filter((f) => f !== x)} value={y.key} onPick={setUp} />
    </div>
  );
  if (!placed.length)
    return (
      <div className="flex flex-col gap-3">
        {axes}
        <p className="text-body text-muted-foreground">None of these give both.</p>
      </div>
    );
  const xs = span(placed.map((i) => num(i, x)));
  const ys = span(placed.map((i) => num(i, y)));
  const crowded = isMany(placed);
  const spots = spotsOf(placed, (i) => ({ x: xs.at(num(i, x)), y: ys.at(num(i, y)) }), crowded);
  const both = (i: Item) => `${say(x, num(i, x))}, ${say(y, num(i, y))}`;
  return (
    <div className="flex flex-col gap-3">
      {axes}
      <div className="relative h-96 overflow-hidden rounded-lg border border-line bg-surface desk:h-[28rem]">
        <span className="absolute top-2 left-3 text-caption text-muted-foreground">{say(y, ys.high)}</span>
        <span className="absolute bottom-7 left-3 text-caption text-muted-foreground">{say(y, ys.low)}</span>
        <span className="absolute bottom-2 left-3 text-caption text-muted-foreground">{say(x, xs.low)}</span>
        <span className="absolute right-3 bottom-2 text-caption text-muted-foreground">{say(x, xs.high)}</span>
        <span className="absolute inset-x-3 bottom-12 border-t border-line" />
        <div className={cn("absolute top-12 bottom-24 desk:right-24 desk:left-24", crowded ? "right-9 left-9" : "right-16 left-16")}>
          {spots.map((spot) => {
            const [item, ...more] = spot.items;
            const style = { left: `${spot.x * 100}%`, bottom: `${spot.y * 100}%` };
            if (more.length)
              return (
                <DropdownMenu key={item.id}>
                  <DropdownMenuTrigger render={<Button variant="ghost" aria-label={`${spot.items.length} close together: ${names(spot.items)}`} style={style} className={cn(SPOT, "w-12")} />}>
                    <span className="relative flex size-9 items-center justify-center rounded-md border border-ink-2 bg-surface text-body font-semibold text-ink shadow-[3px_-3px_0_-1px_var(--color-raised),3px_-3px_0_0_var(--color-ink-2)]">{spot.items.length}</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-72">
                    {spot.items.map((i) => (
                      <DropdownMenuItem key={i.id} className={cn(MENU_ROW, "flex-col items-start gap-0")} onClick={() => onOpen(i)}>
                        <span className="w-full truncate">{titleOf(i)}</span>
                        <span className="text-caption text-muted-foreground">{both(i)}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            return (
              <Button key={item.id} variant="ghost" onClick={() => onOpen(item)} aria-label={`${titleOf(item)}: ${both(item)}`} style={style} className={cn(SPOT, crowded ? "w-11 desk:w-24" : "w-24 desk:w-36")}>
                <Picture item={item} className={cn("rounded-md border border-line", crowded ? "size-9" : "h-11 w-16 desk:h-14 desk:w-20")} />
                <span className={cn("w-full rounded-sm bg-surface/85 text-center text-caption whitespace-normal text-ink", crowded ? "line-clamp-1 phone:hidden" : "line-clamp-2")}>{titleOf(item)}</span>
              </Button>
            );
          })}
        </div>
      </div>
      {crowded && <p className="text-meta text-muted-foreground">A number stands for that many close together. Tap it for their names.</p>}
      {rest.length > 0 && (
        <p className="text-meta text-muted-foreground">
          Not placed: {names(rest)}. {rest.length === 1 ? "Its page doesn't" : "Their pages don't"} give both.
        </p>
      )}
    </div>
  );
}

export function Days({ list, items, onOpen }: ViewProps) {
  const fact = kept(list).find((f) => f.event)!;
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
                    <span className="text-body font-medium text-ink">{titleOf(item)}</span>
                    <span className="text-meta text-ink-2">{aboutItem(list, item, fact.key)}</span>
                  </span>
                  {stoodAt(list, item)}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function PickList({ label, lists, current, onPick }: { label: string; lists: List[]; current?: string; onPick: (id: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="h-11 max-w-full shrink desk:h-8" />}>
        <span className="truncate">{label}</span>
        <ChevronDown aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        {lists.map((l) => (
          <DropdownMenuItem key={l.id} className={cn(MENU_ROW, "justify-between")} onClick={() => onPick(l.id)}>
            <span className="truncate">{l.name}</span>
            {l.id === current && <Check aria-label="It is here now" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export const VIEWS = { ticks: Ticks, cards: Cards, compare: Compare, spread: Spread, days: Days };
