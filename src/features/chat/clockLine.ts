// Sazed's agent loop stores each user message behind a clock line for the model:
// "[Thursday, December 03, 2026 06:19 AM UTC]\n". Same shape as _CLOCK_PREFIX in sazed's activity service.
const CLOCK_LINE = /^\[[^\]\n]{10,80}\]\n/;

/** The user's own words, without the clock line Sazed stored in front of them. */
export function withoutClockLine(text: string): string {
  return text.replace(CLOCK_LINE, "");
}
