import { assertSafeExternalHttpUrl } from '../../../../core/infrastructure/db';
import { HttpUpstreamError } from './atlas-voice.types';

export async function resolveSafeAiEndpointBase(
  rawBaseUrl: string | undefined,
  defaultBase: string,
  usingServerManagedKey: boolean
): Promise<string> {
  const cleanCustom = String(rawBaseUrl || '').trim().replace(/\/+$/, '');
  const cleanDefault = defaultBase.trim().replace(/\/+$/, '');
  if (!cleanCustom || cleanCustom === cleanDefault) {
    if (/^https:\/\/[^/]+/i.test(cleanDefault)) {
      return cleanDefault;
    }
    if (process.env.ALLOW_LOCAL_AI_ENDPOINTS === 'true') {
      return cleanDefault;
    }
    throw new HttpUpstreamError(400, 'RESTRICTED_AI_BASE_URL', 'Endpoint AI lokal tidak diizinkan dari server.');
  }
  if (usingServerManagedKey) {
    throw new HttpUpstreamError(
      400,
      'CUSTOM_BASE_URL_REQUIRES_CLIENT_KEY',
      'Custom baseUrl tidak diizinkan menggunakan API Key server.'
    );
  }
  try {
    await assertSafeExternalHttpUrl(cleanCustom, { allowHttp: false });
  } catch (err: any) {
    throw new HttpUpstreamError(400, 'INVALID_AI_BASE_URL', err?.message || 'URL endpoint AI tidak valid atau dibatasi.');
  }
  return cleanCustom;
}
