export const SETTLED_STATUSES = ['settled', 'paid', 'settlement', 'capture', 'completed'];

let familyTablesReady = false;

export function isFamilyTablesReady(): boolean {
  return familyTablesReady;
}

export function markFamilyTablesReady(): void {
  familyTablesReady = true;
}

export function generatePairCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ATC-${out}`;
}
