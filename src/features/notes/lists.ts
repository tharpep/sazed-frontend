import type { ListCount, SavedLink } from "@/api/notes";
import { itemName } from "./links";

export interface ListItem {
  line: number;
  text: string;
  done: boolean;
}

const ITEM = /^- \[([ xX])\] (.*\S.*)$/;
const BULLET = /^(?:- |\* |• )/;

export function listItems(text: string): ListItem[] {
  const items: ListItem[] = [];
  text.split("\n").forEach((line, index) => {
    const match = ITEM.exec(line);
    if (match) items.push({ line: index, text: match[2].trim(), done: match[1] !== " " });
  });
  return items;
}

export function countItems(text: string): ListCount {
  const items = listItems(text);
  return { done: items.filter((item) => item.done).length, total: items.length };
}

export function shownItems(items: ListItem[]): ListItem[] {
  return [...items.filter((item) => !item.done), ...items.filter((item) => item.done)];
}

export function toggleItem(text: string, line: number): string {
  const lines = text.split("\n");
  const current = lines[line];
  const match = current === undefined ? null : ITEM.exec(current);
  if (!match) return text;
  lines[line] = `- [${match[1] === " " ? "x" : " "}]${current.slice(5)}`;
  return lines.join("\n");
}

function foldSpaces(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function addItem(text: string, label: string): string {
  const folded = foldSpaces(label);
  if (!folded) return text;
  const item = `- [ ] ${folded}`;
  const items = listItems(text);
  if (items.length === 0) return `${text.trimEnd()}\n${item}`;
  const lines = text.split("\n");
  lines.splice(items[items.length - 1].line + 1, 0, item);
  return lines.join("\n");
}

export function clearChecked(text: string): string {
  const kept = text.split("\n").filter((line) => {
    const match = ITEM.exec(line);
    return !match || match[1] === " ";
  });
  const result = kept.join("\n");
  return result.trim() === "" ? "List" : result;
}

function itemLine(line: string): string {
  if (ITEM.test(line)) return line;
  return `- [ ] ${line.trim().replace(BULLET, "").trim()}`;
}

export function asList(text: string): string {
  const lines = text.split("\n").filter((line) => line.trim() !== "");
  if (lines.length === 0) return text;
  return [lines[0], ...lines.slice(1).map(itemLine)].join("\n");
}

export function newListText(name: string, items: string): string {
  const lines = items
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map(itemLine);
  return [foldSpaces(name), ...lines].join("\n");
}

function titleIndex(lines: string[]): number {
  return lines.findIndex((line) => line.trim() !== "" && !ITEM.test(line));
}

export function listTitle(text: string): string {
  const lines = text.split("\n");
  const index = titleIndex(lines);
  if (index === -1) return "List";
  return lines[index].replace(/^[#\s]+/, "").trim() || "List";
}

export function extraText(text: string): string {
  const lines = text.split("\n");
  const index = titleIndex(lines);
  if (index === -1) return "";
  return lines
    .slice(index + 1)
    .filter((line) => !ITEM.test(line))
    .join("\n")
    .trim();
}

export function openPreview(text: string, links: SavedLink[] | undefined): string {
  const items = listItems(text);
  const open = items.filter((item) => !item.done);
  if (open.length > 0) return open.map((item) => itemName(item.text, links)).join(", ");
  return items.length > 0 ? "All done" : "No items yet";
}

export function leftLabel(list: ListCount): string {
  if (list.total === 0) return "Empty";
  const open = list.total - list.done;
  return open > 0 ? `${open} left` : "Done";
}

export function cardItems(text: string, max = 4): { items: ListItem[]; more: number } {
  const shown = shownItems(listItems(text));
  return { items: shown.slice(0, max), more: Math.max(0, shown.length - max) };
}
