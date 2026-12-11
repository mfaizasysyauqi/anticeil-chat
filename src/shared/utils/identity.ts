export const OFFICIAL_DEVELOPER_EMAILS = new Set(['anticeil.official@gmail.com']);

export function isOfficialDeveloperUser(user?: { email?: string | null } | null): boolean {
  const cleanEmail = String(user?.email || '').trim().toLowerCase();
  return Boolean(cleanEmail && OFFICIAL_DEVELOPER_EMAILS.has(cleanEmail));
}

export function formatUsername(username?: string | null): string {
  const clean = String(username || '').trim().replace(/^@+/, '');
  return clean ? `@${clean}` : '';
}
