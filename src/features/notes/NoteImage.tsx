import { useState } from "react";
import { XIcon } from "lucide-react";

import { attachmentUrl } from "@/api/notes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { isAttachment } from "./preview";

/** An image in an opened note: full width, and a tap shows it full screen where the browser's pinch zoom works. */
export function NoteImage({ src, alt }: { src?: string; alt?: string }) {
  const [open, setOpen] = useState(false);
  if (!src) return null;
  const url = isAttachment(src) ? attachmentUrl(src) : src;
  const label = alt || "Image";
  return (
    <>
      <Button
        variant="ghost"
        aria-label={`Open ${label.toLowerCase()} full screen`}
        className="block h-auto w-full rounded-[8px] p-0 hover:bg-transparent"
        onClick={() => setOpen(true)}
      >
        <img
          src={url}
          alt={alt ?? ""}
          loading="lazy"
          className="max-h-[60dvh] w-full rounded-[8px] border border-line bg-raised object-contain"
        />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 items-center justify-center rounded-none bg-black p-0 ring-0 sm:max-w-none"
        >
          <DialogTitle className="sr-only">{label}</DialogTitle>
          <img src={url} alt={alt ?? ""} className="max-h-full max-w-full touch-pinch-zoom object-contain" />
          <DialogClose
            render={
              <Button
                variant="secondary"
                size="icon"
                aria-label="Close"
                className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-2 size-11 rounded-full"
              />
            }
          >
            <XIcon />
          </DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}
