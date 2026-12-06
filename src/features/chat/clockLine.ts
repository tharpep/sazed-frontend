const CLOCK_LINE =
  /^\[(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{2}, \d{4} \d{2}:\d{2} [AP]M [A-Za-z_]+(?:\/[A-Za-z0-9_+-]+)*(?: \| lat -?[\d.e+-]+, lng -?[\d.e+-]+)?\]\n/;

/** The user's own words, without the clock line Sazed stored in front of them. */
export function withoutClockLine(text: string): string {
  return text.replace(CLOCK_LINE, "");
}
