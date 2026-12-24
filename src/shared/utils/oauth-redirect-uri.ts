export function getOAuthRedirectUri(): string {
  const appBase = import.meta.env.BASE_URL.replace(/\/$/, '');
  const appOrigin = import.meta.env.VITE_APP_ORIGIN || window.location.origin;
  return new URL(`${appBase}/redirect`, appOrigin).toString();
}
