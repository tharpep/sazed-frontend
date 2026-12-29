import { useRef, useState } from "react";

import type { SavedLink } from "@/api/notes";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { itemLink, linkName } from "./links";
import { addItem, clearChecked, extraText, listItems, shownItems, toggleItem, type ListItem } from "./lists";
import { domainOf, WORD_LINK } from "./preview";

interface Props {
  text: string;
  links: SavedLink[] | undefined;
  disabled: boolean;
  onText: (next: string) => void;
}

interface RowProps {
  item: ListItem;
  link: SavedLink | null;
  disabled: boolean;
  onToggle: () => void;
}

/** One item. The whole row ticks it, except that a page's title opens the page. */
function ItemRow({ item, link, disabled, onToggle }: RowProps) {
  const row = "flex min-h-11 w-full items-center sm:min-h-0";
  const words = cn("text-body break-words text-ink", item.done && "text-muted-foreground line-through");
  const box = (
    <Checkbox
      checked={item.done}
      disabled={disabled}
      aria-label={link ? linkName(link) : undefined}
      onCheckedChange={onToggle}
    />
  );
  if (!link) {
    return (
      <label className={cn(row, "gap-3 py-2")}>
        {box}
        <span className={cn(words, "min-w-0 flex-1")}>{item.text}</span>
      </label>
    );
  }
  return (
    <div className={row}>
      <label className="relative z-10 -mr-4 flex min-w-11 shrink-0 items-center self-stretch desk:mr-0 desk:min-w-7">{box}</label>
      <a href={link.url} target="_blank" rel="noreferrer" className="group min-w-0 flex-1 py-2">
        <span className={cn(words, "block group-hover:underline")}>{linkName(link)}</span>
        <span className="block text-meta text-muted-foreground">{domainOf(link.url)} {WORD_LINK}</span>
      </a>
    </div>
  );
}

export function ListView({ text, links, disabled, onText }: Props) {
  const [value, setValue] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const items = listItems(text);
  const checked = items.filter((item) => item.done).length;
  const extra = extraText(text);

  function add() {
    if (value.trim() === "") return;
    onText(addItem(text, value));
    setValue("");
    input.current?.focus();
  }

  return (
    <div className="flex flex-col gap-3">
      {extra && <p className="whitespace-pre-wrap text-body text-muted-foreground">{extra}</p>}
      {items.length > 0 && (
        <div className="flex flex-col divide-y divide-line">
          {shownItems(items).map((item) => (
            <ItemRow
              key={item.line}
              item={item}
              link={itemLink(item.text, links)}
              disabled={disabled}
              onToggle={() => onText(toggleItem(text, item.line))}
            />
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Input
          ref={input}
          aria-label="Add an item"
          placeholder="Add an item"
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          className="min-h-11 flex-1 sm:min-h-0"
        />
        <Button disabled={disabled} className="min-h-11 sm:min-h-0" onClick={add}>
          Add
        </Button>
      </div>
      {checked > 0 && (
        <Button
          variant="outline"
          disabled={disabled}
          className="min-h-11 self-start sm:min-h-0"
          onClick={() => onText(clearChecked(text))}
        >
          Clear {checked} checked
        </Button>
      )}
    </div>
  );
}
