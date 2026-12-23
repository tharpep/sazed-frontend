import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { addItem, clearChecked, extraText, listItems, shownItems, toggleItem } from "./lists";

interface Props {
  text: string;
  disabled: boolean;
  onText: (next: string) => void;
}

export function ListView({ text, disabled, onText }: Props) {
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
            <label key={item.line} className="flex min-h-11 w-full items-center gap-3 py-2 sm:min-h-0">
              <Checkbox
                checked={item.done}
                disabled={disabled}
                onCheckedChange={() => onText(toggleItem(text, item.line))}
              />
              <span className={cn("min-w-0 flex-1 text-body text-ink", item.done && "text-muted-foreground line-through")}>
                {item.text}
              </span>
            </label>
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
