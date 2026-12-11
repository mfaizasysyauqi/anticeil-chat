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

export { formatRemainingCooldown } from '../../domain/usecases/format-remaining-cooldown';
