import { useEffect, useRef, useState } from "react";

import { pushOver } from "@/nav/history";

/** Something opened over a sheet: Back closes it alone, and closing it takes its history entry away. */
export function useBackCloses() {
  const [open, setOpen] = useState(false);
  const held = useRef(false);

  useEffect(() => {
    if (!open) return;
    const onPop = () => {
      held.current = false;
      setOpen(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open]);

  useEffect(
    () => () => {
      if (!held.current) return;
      held.current = false;
      window.history.back();
    },
    []
  );

  const show = () => {
    if (held.current) return;
    held.current = true;
    pushOver();
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    if (!held.current) return;
    held.current = false;
    window.history.back();
  };
  return { open, show, close };
}
