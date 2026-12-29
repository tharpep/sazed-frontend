export interface Source {
  n: string;
  url: string;
  domain: string;
}

const CITATION = /[ \t]*\[(\d+)\][ \t]*\((https?:\/\/[^)\s]+)\)[ \t]*,?/g;
const BARE_PAREN_LINK = /(?<!\][ \t]*)[ \t]*\((https?:\/\/[^)\s]+)\)/g;
const ANY_LINK = /[ \t]*\(?https?:\/\/[^\s)]*\)?/g;
const SEARCH_LINK = /^https?:\/\/(www\.)?google\.[a-z.]+\/search/;
export const WORD_LINK = "↗";
const LINK_ONLY = /^(https?:\/\/\S+|<https?:\/\/[^\s<>]+>)$/i;
const SENTENCE_END = /[.?!](\s|$)/;
const IMAGE_LINE = /^\s*!\[[^\]]*\]\(\/?(attachments\/[^)\s]+)\)\s*$/;

/** The first non-empty line of the text read in a note's images, or "". */
export function imageTitle(imageText: string | null | undefined): string {
  return (imageText ?? "").split("\n").find((line) => line.trim() !== "")?.trim() ?? "";
}

/** The note's text with its image lines left out, for anywhere that reads it as words. */
export function withoutImages(text: string): string {
  return text
    .split("\n")
    .filter((line) => !IMAGE_LINE.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function isAttachment(src: string): boolean {
  return /^\/?attachments\//.test(src);
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function sourcesOf(text: string): Source[] {
  const seen = new Map<string, Source>();
  for (const m of text.matchAll(CITATION)) {
    if (!seen.has(m[2])) seen.set(m[2], { n: m[1], url: m[2], domain: domainOf(m[2]) });
  }
  for (const m of text.replace(CITATION, " ").matchAll(BARE_PAREN_LINK)) {
    if (!seen.has(m[1]) && !SEARCH_LINK.test(m[1])) {
      seen.set(m[1], { n: String(seen.size + 1), url: m[1], domain: domainOf(m[1]) });
    }
  }
  return [...seen.values()];
}

export function stripCitations(text: string): string {
  return withoutImages(text)
    .replace(CITATION, " ")
    .replace(BARE_PAREN_LINK, " ")
    .replace(ANY_LINK, " ")
    .replace(/ +([.,;:!?])/g, "$1").replace(/ +\n/g, "\n").replace(/ {2,}/g, " ").trimEnd();
}

/** Citations become markdown links named by their number, and a link in brackets after a word becomes ↗. */
export function linkCitations(text: string): string {
  return text
    .replace(CITATION, (_, n: string, url: string) => ` [${n}](${url})`)
    .replace(BARE_PAREN_LINK, (_, url: string) => ` [${WORD_LINK}](${url})`);
}

export function isLinkOnly(text: string): boolean {
  return LINK_ONLY.test(text.trim());
}

/** The address of a text that is only a link, without the angle brackets some apps add. */
export function onlyLink(text: string): string {
  return text.trim().replace(/^<|>$/g, "");
}

export function titleAndRest(text: string): { title: string; rest: string } {
  const clean = stripCitations(text).trim();
  const [first, ...more] = clean.split("\n");
  const heading = first.match(/^#{1,6}\s+(.*)/);
  if (heading) return { title: heading[1].trim(), rest: more.join("\n").trim() };
  const end = first.search(SENTENCE_END);
  if (end > 0) {
    return { title: first.slice(0, end + 1), rest: [first.slice(end + 1).trim(), ...more].join("\n").trim() };
  }
  return { title: first, rest: more.join("\n").trim() };
}

/** The note as the sheet renders it: citations as links, and a single line break read as a new paragraph. */
export function forReading(text: string): string {
  return linkCitations(text).replace(/([^\n])\n(?=[^\n\s\-*•#|>])/g, "$1\n\n");
}

/** Markdown read as plain lines: no heading marks, emphasis, rules or blank lines, bullets as "•". */
export function flatten(md: string): string {
  return md
    .split("\n")
    .map((line) =>
      /^\s*([-*_])(\s*\1){2,}\s*$/.test(line)
        ? ""
        : line
            .replace(/^#{1,6}\s+/, "")
            .replace(/^\s*[-*•]\s+\[( |x)\]\s+/i, "☐ ")
            .replace(/^\s*[-*]\s+/, "• ")
            .replace(/\*\*|__|`/g, "")
            .replace(/(^|\s)([_*])(\S(?:[^\n]*?\S)?)\2(?=$|[\s.,;:!?)])/g, "$1$3")
            .trim()
    )
    .join("\n")
    .replace(/\n{2,}/g, "\n");
}
