import { isConsoleLink, parseOpenLink, type OpenKind } from "@/nav/openRef";

import type { CardLink } from "./marks";

/** An https link on github.com, the only place a PR link may point. */
export function isGitHubLink(href: string): boolean {
  try {
    const url = new URL(href);
    return url.protocol === "https:" && url.hostname === "github.com";
  } catch {
    return false;
  }
}

export const githubLink = (label: string, href: string): CardLink => ({ label, href, safe: isGitHubLink(href) });

export const consoleLink = (label: string, href: string): CardLink => ({ label, href, safe: isConsoleLink(href) });

/** A console link that opens one kind of item, `?open=<kind>:<id>`, and no other shape; with an id, only that item. */
export function openLink(label: string, href: string, kind: OpenKind, id?: string): CardLink {
  let search = "";
  try {
    search = new URL(href).search;
  } catch {
    return { label, href, safe: false };
  }
  const target = parseOpenLink(search);
  return { label, href, safe: isConsoleLink(href) && target?.kind === kind && (id == null || target.id === id) };
}
