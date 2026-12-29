import { useEffect, useLayoutEffect, useRef, useState } from "react";

export const SETTLE_MS = 450;

export function useSettleWhen(key: string): boolean {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [settling, setSettling] = useState(false);
  useLayoutEffect(() => {
    setSettling(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setSettling(false), SETTLE_MS);
  }, [key]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return settling;
}
