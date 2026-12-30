import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import { ImagePlus, LoaderCircle, Mic, Square, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localDay } from "@/features/home/swaps";
import { lower, shortDay } from "@/features/returns/returns";
import { WhenPicker } from "@/features/returns/WhenPicker";
import { useDictation } from "@/hooks/useDictation";
import { addCapture } from "./captureQueue";
import { MAX_IMAGES, UNREADABLE, prepareImage } from "./images";

interface Props {
  /** The textarea, for a caller that hands focus to it inside a tap (iOS raises the keyboard only then). */
  inputRef?: Ref<HTMLTextAreaElement>;
  /** Fires once the capture is queued in the browser, before it reaches the server. */
  onSaved?: () => void;
}

interface Picked {
  key: string;
  name: string;
  blob: Blob | null;
  url: string | null;
  error: string | null;
}

let pickedCount = 0;

function imageFiles(files: FileList | null | undefined): File[] {
  return Array.from(files ?? []).filter((f) => f.type.startsWith("image/"));
}

export function CaptureBox({ inputRef, onSaved }: Props = {}) {
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const [picked, setPicked] = useState<Picked[]>([]);
  const today = localDay(new Date());
  const [backOn, setBackOn] = useState<string | null>(null);
  const [tooMany, setTooMany] = useState(false);
  const textarea = useRef<HTMLTextAreaElement | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const urls = useRef(new Set<string>());
  const setTextarea = useCallback(
    (el: HTMLTextAreaElement | null) => {
      textarea.current = el;
      if (typeof inputRef === "function") inputRef(el);
      else if (inputRef) inputRef.current = el;
    },
    [inputRef]
  );
  const dictation = useDictation({
    onText: (spoken) => setText((t) => (t.trim() ? `${t.trimEnd()} ${spoken}` : spoken)),
  });
  const recording = dictation.state === "recording";
  const transcribing = dictation.state === "transcribing";
  const preparing = picked.some((p) => !p.blob && !p.error);
  const images = picked.flatMap((p) => (p.blob ? [p.blob] : []));
  const ready = (text.trim() !== "" || images.length > 0) && !preparing && !recording && !transcribing;

  useLayoutEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  useEffect(() => {
    const held = urls.current;
    return () => held.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function release(entry: Picked) {
    if (!entry.url) return;
    URL.revokeObjectURL(entry.url);
    urls.current.delete(entry.url);
  }

  function addImages(files: File[]) {
    if (files.length === 0) return;
    const room = Math.max(0, MAX_IMAGES - picked.length);
    setTooMany(files.length > room);
    const taken = files.slice(0, room).map((file) => ({ file, key: `img-${++pickedCount}` }));
    setPicked((now) => [
      ...now,
      ...taken.map(({ file, key }) => ({ key, name: file.name || "image", blob: null, url: null, error: null })),
    ]);
    for (const { file, key } of taken) {
      prepareImage(file).then(
        (blob) => {
          const url = URL.createObjectURL(blob);
          urls.current.add(url);
          setPicked((now) => now.map((p) => (p.key === key ? { ...p, blob, url } : p)));
        },
        (err: unknown) => {
          const error = err instanceof Error ? err.message : UNREADABLE;
          setPicked((now) => now.map((p) => (p.key === key ? { ...p, error } : p)));
        }
      );
    }
  }

  function removeImage(key: string) {
    const entry = picked.find((p) => p.key === key);
    if (entry) release(entry);
    setPicked((now) => now.filter((p) => p.key !== key));
    setTooMany(false);
  }

  function send() {
    if (!ready) return;
    addCapture(text.trim(), images, backOn);
    picked.forEach(release);
    setPicked([]);
    setTooMany(false);
    setText("");
    setBackOn(null);
    setFocused(false);
    onSaved?.();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey) || e.nativeEvent.isComposing) return;
    e.preventDefault();
    send();
  }

  function onPaste(e: React.ClipboardEvent) {
    const files = imageFiles(e.clipboardData.files);
    if (files.length === 0) return;
    e.preventDefault();
    addImages(files);
  }

  function onDragOver(e: React.DragEvent) {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }

  function onDrop(e: React.DragEvent) {
    const files = imageFiles(e.dataTransfer.files);
    if (files.length === 0) return;
    e.preventDefault();
    addImages(files);
  }

  return (
    <section aria-label="New note" className="flex flex-col gap-1.5">
      <div
        onDragOver={onDragOver}
        onDrop={onDrop}
        className="flex flex-col rounded-[12px] border border-line bg-surface focus-within:border-primary"
      >
        {picked.length > 0 && (
          <ul aria-label="Images" className="flex gap-2 overflow-x-auto px-3 pt-2">
            {picked.map((p) => (
              <li key={p.key} className="flex w-16 shrink-0 flex-col gap-1">
                <span className="relative block size-16 overflow-hidden rounded-[8px] border border-line bg-raised">
                  {p.url && <img src={p.url} alt={p.name} className="size-full object-cover" />}
                  {!p.url && !p.error && (
                    <LoaderCircle
                      aria-label="Preparing"
                      className="absolute inset-0 m-auto size-4 animate-spin text-muted-foreground"
                    />
                  )}
                  <Button
                    variant="secondary"
                    size="icon"
                    aria-label={`Remove ${p.name}`}
                    className="absolute top-0.5 right-0.5 size-6 rounded-full after:absolute after:-inset-2.5 after:content-['']"
                    onClick={() => removeImage(p.key)}
                  >
                    <X className="size-3.5" />
                  </Button>
                </span>
                {p.error && (
                  <span role="alert" title={p.error} className="text-caption line-clamp-3 text-destructive">
                    {p.error}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="flex min-h-12 items-end gap-1.5 py-0.5 pr-1.5 pl-3">
          <textarea
            ref={setTextarea}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onPaste={onPaste}
            placeholder="Type a note, paste a link"
            aria-label="Note"
            className="max-h-[50dvh] min-h-11 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-base text-ink outline-none placeholder:text-muted-foreground disabled:opacity-60 sm:py-3 sm:text-body"
          />
          {(focused || text !== "" || picked.length > 0) && (
            <div className="flex min-h-11 items-center">
              <Button className="min-h-11 sm:min-h-0" disabled={!ready} onClick={send}>
                Send
              </Button>
            </div>
          )}
          <div className="flex min-h-11 items-center">
            <Button
              variant="ghost"
              className="min-h-11 min-w-11 sm:min-h-0 sm:min-w-8"
              aria-label="Add a photo or screenshot"
              disabled={picked.length >= MAX_IMAGES}
              onClick={() => fileInput.current?.click()}
            >
              <ImagePlus />
            </Button>
            <Input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
              onChange={(e) => {
                addImages(imageFiles(e.target.files));
                e.target.value = "";
              }}
            />
          </div>
          {dictation.supported && (
            <div className="flex min-h-11 items-center">
              <Button
                variant="ghost"
                className="min-h-11 min-w-11 aria-pressed:text-err sm:min-h-0 sm:min-w-8"
                disabled={transcribing}
                aria-pressed={recording}
                aria-label={recording ? "Stop dictating" : transcribing ? "Transcribing" : "Dictate"}
                onClick={dictation.toggle}
              >
                {recording ? <Square fill="currentColor" /> : transcribing ? <LoaderCircle className="animate-spin" /> : <Mic />}
                {recording ? "Recording" : transcribing ? "Transcribing" : null}
              </Button>
            </div>
          )}
        </div>
      </div>
      {tooMany && <p className="text-meta text-destructive">Up to {MAX_IMAGES} images in one note.</p>}
      {dictation.error && (
        <p role="alert" className="text-meta text-destructive">
          {dictation.error}
        </p>
      )}
      {text === "" && picked.length === 0 ? (
        <p className="text-caption text-muted-foreground">No folder, kind or tag to pick.</p>
      ) : backOn ? (
        <div className="flex items-center gap-2">
          <span className="text-meta text-ink-2">Comes back {lower(shortDay(backOn, today))}</span>
          <Button variant="ghost" className="h-11 desk:h-8" onClick={() => setBackOn(null)}>
            Don't bring it back
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <span className="text-meta text-ink-2">Bring it back?</span>
          <WhenPicker today={today} onPick={setBackOn} />
        </div>
      )}
    </section>
  );
}
