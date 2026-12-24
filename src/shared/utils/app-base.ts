// Vite supplies the same base for bundled assets and React Router.
export const appBase = import.meta.env.BASE_URL.replace(/\/$/, '');

export function appPathname(): string {
  const pathname = window.location.pathname;
  if (appBase && (pathname === appBase || pathname.startsWith(appBase + '/'))) {
    return pathname.slice(appBase.length) || '/';
  }
  return pathname;
}

export function withAppBase(path: string): string {
  if (!appBase || !path.startsWith('/') || path.startsWith('//')) return path;
  if (path === appBase || path.startsWith(appBase + '/')) return path;
  return appBase + path;
}
