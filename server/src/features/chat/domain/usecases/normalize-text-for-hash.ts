export function normalizeTextForHash(text: string): string {
  return String(text || '').trim().replace(/\s+/g, ' ');
}
