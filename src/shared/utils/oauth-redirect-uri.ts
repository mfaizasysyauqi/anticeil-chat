export function getOAuthRedirectUri(): string {
  const appBase = import.meta.env.BASE_URL.replace(/\/$/, '');
  const appOrigin = import.meta.env.PROD ? 'https://anticeil.com' : window.location.origin;
  return new URL(`${appBase}/redirect`, appOrigin).toString();
}
