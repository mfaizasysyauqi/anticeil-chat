export function getColonyInitials(name?: string): string {
  if (!name) return 'C';
  const clean = name.trim();
  if (!clean) return 'C';

  // Multi-word split by spaces, hyphens, or underscores
  const words = clean.split(/[\s_-]+/).filter(Boolean);
  if (words.length > 1) {
    return words.slice(0, 3).map((w) => w[0]).join('');
  }

  // CamelCase check (e.g. "MyColony" -> "MC")
  const camelWords = clean.match(/[A-Z][a-z0-9]*/g);
  if (camelWords && camelWords.length > 1) {
    return camelWords.slice(0, 3).map((w) => w[0]).join('');
  }

  // Single word
  return clean.length <= 2 ? clean : clean[0];
}
