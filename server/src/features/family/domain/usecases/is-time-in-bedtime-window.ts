export function isTimeInBedtimeWindow(hhmm: string, start: string, end: string): boolean {
  if (start === end) return false;
  if (start < end) {
    return hhmm >= start && hhmm < end;
  }
  return hhmm >= start || hhmm < end;
}
