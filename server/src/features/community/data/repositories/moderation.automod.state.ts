const repeatedContentWindow = new Map<string, { content: string; time: number }>();
const newMemberRateWindow = new Map<string, number>();

export function getRepeatedContentWindow() {
  return repeatedContentWindow;
}

export function getNewMemberRateWindow() {
  return newMemberRateWindow;
}
