const DEV_HOSTNAME_PREFIXES = ['dev.', 'dev-'];
const DEV_HOSTNAME_PARTS = ['localhost', '127.0.0.1'];

const ANT_APPS_DIRECTORY_URL = {
  development: 'https://dev-app.anticeil.com/antapps',
  production: 'https://app.anticeil.com/antapps',
};

function isDevHostname(hostname: string): boolean {
  return (
    DEV_HOSTNAME_PREFIXES.some((prefix) => hostname.startsWith(prefix)) ||
    DEV_HOSTNAME_PARTS.some((part) => hostname.includes(part))
  );
}

function isDevEnvironment(): boolean {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  return isDevHostname(window.location.hostname);
}

export function resolveAntAppsDirectoryUrl(): string {
  return isDevEnvironment() ? ANT_APPS_DIRECTORY_URL.development : ANT_APPS_DIRECTORY_URL.production;
}
