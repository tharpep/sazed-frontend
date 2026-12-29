import { useMemo } from "react";

import { useNavStore } from "@/store/navStore";
import { dismissRepeat, useCaptureQueue } from "./captureQueue";
import { repeatText } from "./links";
import { NotesToast } from "./NotesToast";

/** Says a link was saved before, wherever it was captured from. */
export function RepeatToast() {
  const { repeat } = useCaptureQueue();
  const toast = useMemo(
    () =>
      repeat && {
        text: repeatText(repeat, new Date()),
        action: {
          label: "Open it",
          run: () => useNavStore.getState().openItem({ kind: "note", id: repeat.path }),
        },
      },
    [repeat]
  );
  return <NotesToast toast={toast} onDone={dismissRepeat} />;
}
