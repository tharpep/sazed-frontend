import { useMemo } from "react";

import { dismissRepeat, useCaptureQueue } from "./captureQueue";
import { repeatText } from "./links";
import { requestNote } from "./noteRequest";
import { NotesToast } from "./NotesToast";

/** Says a link was saved before, wherever it was captured from. */
export function RepeatToast() {
  const repeat = useCaptureQueue().repeats[0] ?? null;
  const toast = useMemo(
    () =>
      repeat && {
        text: repeatText(repeat, new Date()),
        action: { label: "Open it", run: () => requestNote(repeat.path) },
      },
    [repeat]
  );
  return <NotesToast toast={toast} onDone={dismissRepeat} />;
}
