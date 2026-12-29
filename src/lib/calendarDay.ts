export function calendarDay(due: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(due);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
