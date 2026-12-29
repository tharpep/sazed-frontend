import { attachmentUrl, type SavedLink } from "@/api/notes";
import { Fold } from "@/components/system";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { linkName, linkNotice } from "./links";
import { domainOf } from "./preview";

/** What the page behind a saved link says: its picture, title, one line and words. */
export function LinkPage({ link }: { link: SavedLink }) {
  const notice = linkNotice(link);
  return (
    <section aria-label="The page" className="flex flex-col gap-3">
      {link.picture && (
        <img
          src={attachmentUrl(link.picture)}
          alt=""
          className="aspect-video w-full rounded-[10px] bg-raised object-cover"
        />
      )}
      <div className="flex flex-col gap-0.5">
        <h3 className="text-title font-medium break-words text-ink">{linkName(link)}</h3>
        <p className="text-meta text-muted-foreground">{domainOf(link.url)}</p>
      </div>
      {notice && <p className={cn("text-body", link.state === "gone" ? "text-warn" : "text-ink-2")}>{notice}</p>}
      {link.line && <p className="text-body break-words text-ink-2">{link.line}</p>}
      <a
        href={link.url}
        target="_blank"
        rel="noreferrer"
        className={cn(buttonVariants(), "min-h-11 self-start desk:min-h-0")}
      >
        Open the page
      </a>
      {link.words && (
        <Fold title="Words on the page">
          <p className="text-body break-words whitespace-pre-line text-ink-2">{link.words}</p>
        </Fold>
      )}
    </section>
  );
}
