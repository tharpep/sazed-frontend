import { useEffect, useState } from "react";

// A phone is narrow, or a touch screen turned landscape: wider than 640px but short. A fine pointer
// keeps short desktop windows and the Tauri window (min 480px tall) on the desktop shell.
// globals.css repeats this query in its `phone` and `desk` variants; useIsMobile.test.ts pins both.
export const PHONE_QUERY =
  "(max-width: 639px), (max-height: 500px) and (pointer: coarse) and (orientation: landscape)";

export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia(PHONE_QUERY).matches
  );

  useEffect(() => {
    const mql = window.matchMedia(PHONE_QUERY);
    const onChange = () => setIsMobile(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}
