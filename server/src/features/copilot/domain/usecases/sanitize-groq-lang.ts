export function sanitizeGroqLang(lang?: string): string | undefined {
  const clean = String(lang || '').trim();
  if (!clean || clean === 'auto') return undefined;
  return clean.split('-')[0].toLowerCase();
}
