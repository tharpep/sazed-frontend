import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

import { ListRow, ListSection } from "@/components/system";
import { NoteImage } from "./NoteImage";
import { WORD_LINK, forReading, isLinkOnly, onlyLink, sourcesOf } from "./preview";

const MARKDOWN: Components = {
  a: ({ href, children }) => {
    const label = String(Array.isArray(children) ? children.join("") : children);
    if (/^\d+$/.test(label) || label === WORD_LINK) {
      return (
        <sup>
          <a href={href} target="_blank" rel="noreferrer" className="text-primary">
            {label}
          </a>
        </sup>
      );
    }
    return (
      <a href={href} target="_blank" rel="noreferrer" className="break-all text-primary underline">
        {children}
      </a>
    );
  },
  h1: ({ children }) => <h3 className="text-title font-medium text-ink">{children}</h3>,
  h2: ({ children }) => <h3 className="text-title font-medium text-ink">{children}</h3>,
  h3: ({ children }) => <h4 className="text-body font-medium text-ink">{children}</h4>,
  p: ({ children }) => <p className="text-body text-ink [overflow-wrap:anywhere]">{children}</p>,
  ul: ({ children }) => <ul className="text-body list-disc space-y-1 pl-5 text-ink">{children}</ul>,
  ol: ({ children }) => <ol className="text-body list-decimal space-y-1 pl-5 text-ink">{children}</ol>,
  strong: ({ children }) => <strong className="font-medium">{children}</strong>,
  img: ({ src, alt }) => <NoteImage src={typeof src === "string" ? src : undefined} alt={alt} />,
};

/** A note read as formatted text: citations become numbered links and are listed under Sources. */
export function NoteText({ text }: { text: string }) {
  if (isLinkOnly(text)) {
    return (
      <a href={onlyLink(text)} target="_blank" rel="noreferrer" className="text-body break-all text-primary underline">
        {onlyLink(text)}
      </a>
    );
  }
  const sources = sourcesOf(text);
  return (
    <div className="flex flex-col gap-3">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>
        {forReading(text)}
      </ReactMarkdown>
      {sources.length > 0 && (
        <ListSection title="Sources">
          {sources.map((s) => (
            <ListRow
              key={s.url}
              flush
              title={s.domain}
              description={s.url}
              meta={<span className="font-mono">{s.n}</span>}
              onClick={() => window.open(s.url, "_blank", "noreferrer")}
            />
          ))}
        </ListSection>
      )}
    </div>
  );
}
