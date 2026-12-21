export type PasswordStrength = 'weak' | 'medium' | 'strong';

export const PASSWORD_MIN_LENGTH = 8;

const COMMON_PASSWORDS = new Set([
  'password',
  'password123',
  '12345678',
  '123456789',
  'qwerty123',
  'iloveyou',
  'admin123',
  'anticeil123',
  'welcome123',
]);

export function getPasswordStrength(password: string): PasswordStrength {
  const value = password || '';
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((pattern) =>
    pattern.test(value)
  ).length;

  if (value.length < PASSWORD_MIN_LENGTH) return 'weak';
  if (COMMON_PASSWORDS.has(value.toLowerCase())) return 'weak';
  if (classes < 2) return 'weak';
  if (value.length >= 12 && classes >= 3) return 'strong';
  if (value.length >= 10 && classes >= 4) return 'strong';
  return 'medium';
}
