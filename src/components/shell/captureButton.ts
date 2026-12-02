import type { HubId } from "@/nav/hubViews";

/** Whether the shell offers Capture on this view. On phones the + would cover Chat's send button and
 * stack on Home's docked composer; Notes has its own capture box in both frames. */
export function showsCapture(hub: HubId, view: string, phone: boolean): boolean {
  if (hub === "library" && view === "notes") return false;
  return !phone || (hub !== "chat" && hub !== "home");
}

// Sheets, dialogs and the phone reader cover the page, and the keyboard needs the space; the + would
// float over their scrim or ride above the keyboard. A writing surface (the Journal editor) is like
// Notes: a tap there means the text, not Capture. The DOM already knows when, so no page reports it.
export const CAPTURE_COVERED_CLASS =
  "in-data-[keyboard=up]:hidden [html:has([role=dialog])_&]:hidden [html:has([data-slot=reader])_&]:hidden [html:has([data-slot=journal-editor])_&]:hidden";
