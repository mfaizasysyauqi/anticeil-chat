import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';


export function normalizeUsernameInput(raw?: string | null): string {
  return String(raw || '').trim().replace(/^@+/, '').toLowerCase();
}

export function normalizeFullNameInput(raw?: string | null): string {
  return String(raw || '').trim().replace(/\s+/g, ' ');
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const clean = normalizeFullNameInput(fullName);
  const spaceIdx = clean.indexOf(' ');
  if (spaceIdx === -1) {
    return { firstName: clean, lastName: '' };
  }
  return {
    firstName: clean.slice(0, spaceIdx),
    lastName: clean.slice(spaceIdx + 1),
  };
}

export function formatRemainingCooldown(targetIso?: string | null): string {
  if (!targetIso) return '';
  const diff = new Date(targetIso).getTime() - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return '0 menit';
  const totalMinutes = Math.ceil(diff / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days} hari ${hours} jam` : `${days} hari`;
  if (hours > 0) return mins > 0 ? `${hours} jam ${mins} menit` : `${hours} jam`;
  return `${mins} menit`;
}
