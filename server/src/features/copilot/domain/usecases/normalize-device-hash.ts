import crypto from 'crypto';

export function normalizeDeviceHash(raw?: string | null): string | null {
  const clean = String(raw || '').trim();
  if (!clean) return null;
  if (/^[a-f0-9]{64}$/i.test(clean)) return clean.toLowerCase();
  return crypto.createHash('sha256').update(clean).digest('hex');
}
