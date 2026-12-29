import { useCallback, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import { getDigest, markFine, type Digest, type DigestLine } from "@/api/record";
import { useVisiblePoll } from "@/hooks/useVisiblePoll";

import { withFine, withoutFine } from "./digest";

const DIGEST_POLL_MS = 60_000;
const DIGEST_DAYS = 2;

export type FineNote = "failed" | "running" | "gone";

export function useDigest() {
  const [digest, setDigest] = useState<Digest | null>(null);
  const [note, setNote] = useState<FineNote | null>(null);
  const marks = useRef({ inflight: 0, version: 0, conflicted: false });

  const loadDigest = useCallback(() => {
    const sentAt = marks.current.version;
    getDigest(DIGEST_DAYS).then(
      (d) => marks.current.inflight === 0 && marks.current.version === sentAt && setDigest(d),
      () => undefined
    );
  }, []);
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

  return { digest, note, fine, clearNote };
}
