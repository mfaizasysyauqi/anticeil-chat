export const SETTLED_STATUSES = ['settled', 'paid', 'settlement', 'capture', 'completed'];

let familyTablesReady = false;

export function isFamilyTablesReady(): boolean {
  return familyTablesReady;
}

export function markFamilyTablesReady(): void {
  familyTablesReady = true;
}
