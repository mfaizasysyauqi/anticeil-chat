import { normalizeTextForHash } from './normalize-text-for-hash';

export function isTriviallyUntranslatable(text: string): boolean {
  const trimmed = normalizeTextForHash(text);
  if (!trimmed || trimmed.length < 2) return true;
  if (/^(https?:\/\/\S+|www\.\S+)$/i.test(trimmed)) return true;
  if (/^(<@[!&]?\d+>\s*)+$/.test(trimmed)) return true;
  if (/^[\p{P}\p{S}\d\s]+$/u.test(trimmed)) return true;
  if (/^```[\s\S]*```$/.test(trimmed)) return true;
  return false;
}
