import { useCallback, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import { getDigest, markFine, type Digest, type DigestLine } from "@/api/record";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { withFine, withoutFine } from "./digest";
import { giveUp } from "./giveUp";

const DIGEST_POLL_MS = 60_000;
const DIGEST_DAYS = 2;

export type FineNote = "failed" | "running" | "gone";

export function useDigest(wanted: boolean) {
  const [digest, setDigest] = useState<Digest | null>(null);
  const [note, setNote] = useState<FineNote | null>(null);
  const [failed, setFailed] = useState(false);
  const marks = useRef({ inflight: 0, version: 0, conflicted: false });

  const loadDigest = useCallback(() => {
    if (!wanted) return;
    const sentAt = marks.current.version;
    giveUp(getDigest(DIGEST_DAYS)).then(
      (d) => marks.current.inflight === 0 && marks.current.version === sentAt && setDigest(d),
      () => setFailed(true)
    );
  }, [wanted]);
  useVisiblePoll(loadDigest, DIGEST_POLL_MS);

  const fine = (line: DigestLine) => {
    const m = marks.current;
    setNote(null);
    m.inflight += 1;
    m.version += 1;
    setDigest((d) => d && withFine(d, line.id));
    markFine(line.id)
      .catch((err: unknown) => {
        const status = err instanceof ApiError ? err.status : null;
        const conflict = status === 409 || status === 404;
        m.conflicted ||= conflict;
        setDigest((d) => d && withoutFine(d, line.id));
        setNote(status === 409 ? "running" : status === 404 ? "gone" : "failed");
      })
      .finally(() => {
        m.inflight -= 1;
        m.version += 1;
        if (m.inflight === 0 && m.conflicted) {
          m.conflicted = false;
          loadDigest();
        }
      });
  };
  const clearNote = useCallback(() => setNote(null), []);

  return { digest, unloaded: failed && digest === null, note, fine, clearNote };
}
