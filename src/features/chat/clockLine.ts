// Sazed's agent loop stores each user message behind a clock line for the model, written as
// f"[{%A, %B %d, %Y} {%I:%M %p} {tz.key}]\n" (app/agent/loop.py): "[Thursday, December 03, 2026 06:19 AM UTC]".
// Only that exact shape is dropped, so a user's own bracketed first line stays.
const CLOCK_LINE =
  /^\[(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{2}, \d{4} \d{2}:\d{2} [AP]M [A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*\]\n/;

/** The user's own words, without the clock line Sazed stored in front of them. */
export function withoutClockLine(text: string): string {
  return text.replace(CLOCK_LINE, "");
}
