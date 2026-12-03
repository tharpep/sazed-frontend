import type { CSSProperties } from "react";

// DESIGN.md section 7: the Display's distance scale. Inline styles, because the console's type
// classes stop at 22px and tailwind-merge would read a custom text-* name as a colour.
export const T: Record<"label" | "row" | "answer" | "far", CSSProperties> = {
  label: { fontSize: 14, lineHeight: "20px" },
  row: { fontSize: 18, lineHeight: "26px" },
  answer: { fontSize: 20, lineHeight: "29px" },
  far: { fontSize: 22, lineHeight: "30px" },
};
