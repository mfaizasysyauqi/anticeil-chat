import dns from 'dns';
import net from 'net';
import { env } from '../config/env';

export function isPrivateOrLocalIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;
  if (clean.startsWith('::ffff:')) {
    return isPrivateOrLocalIp(clean.slice(7));
  }
  if (clean === '::1' || clean === '::') return true;
  if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('ff')) {
    return true;
  }
  const ver = net.isIP(clean);
  if (ver === 4) {
    const parts = clean.split('.').map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (ver === 6) {
    return clean === '::1' || clean === '::' || /^f[cd][0-9a-f]{2}:/i.test(clean) || /^fe[89ab][0-9a-f]:/i.test(clean);
  }
  return true;
}

export async function assertSafeExternalHttpUrl(
  rawUrl: string,
  options?: { allowHttp?: boolean }
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error('Invalid external URL');
  }
  const allowHttp = options?.allowHttp !== false;
  const validProtocol = parsed.protocol === 'https:' || (allowHttp && parsed.protocol === 'http:');
  if (!validProtocol) {
    throw new Error('Unsupported URL scheme');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL credentials are not permitted');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host === 'metadata.google.internal' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error('Restricted hostname');
  }
  if (net.isIP(host)) {
    if (isPrivateOrLocalIp(host)) {
      throw new Error('Private or loopback IP addresses are not permitted');
    }
    return parsed;
  }
  const records = await dns.promises.lookup(host, { all: true }).catch(() => []);
  if (!records || records.length === 0) {
    throw new Error('Unable to resolve hostname');
  }
  for (const rec of records) {
    if (isPrivateOrLocalIp(rec.address)) {
      throw new Error('Destination resolves to a restricted IP address');
    }
  }
  return parsed;
}

export function resolveAllowedRedirectUrl(rawUrl?: string | null, fallbackPath = '/'): string {
  const candidate = String(rawUrl || '').trim();
  const base = env.oauthRedirectBaseUrl || env.frontendUrl || 'https://app.anticeil.com';
  if (candidate.startsWith('/') && !candidate.startsWith('//')) {
    return `${base}${candidate}`;
  }
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (env.isAllowedOrigin(parsed.origin)) {
        return parsed.toString();
      }
    } catch {}
  }
  if (fallbackPath.startsWith('http://') || fallbackPath.startsWith('https://')) {
    try {
      const fbParsed = new URL(fallbackPath);
      if (env.isAllowedOrigin(fbParsed.origin)) {
        return fbParsed.toString();
      }
    } catch {}
  }
  const cleanFallback = fallbackPath.startsWith('/') ? fallbackPath : `/${fallbackPath}`;
  return `${base}${cleanFallback}`;
}
