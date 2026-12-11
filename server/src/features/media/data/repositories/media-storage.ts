import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env } from '../../../../core/config/env';

export function isS3Configured(): boolean {
  return Boolean(
    env.s3.endpoint() && env.s3.bucket() && env.s3.accessKeyId() && env.s3.secretAccessKey()
  );
}

function hmac(key: crypto.BinaryLike, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export async function signAndSendS3(
  method: 'GET' | 'PUT' | 'DELETE',
  s3Key: string,
  body?: Buffer,
  contentType?: string
): Promise<Response> {
  const endpoint = env.s3.endpoint().replace(/\/+$/, '');
  const bucket = env.s3.bucket();
  const region = env.s3.region() || 'auto';
  const encodedPath = `/${bucket}/${s3Key.split('/').map(encodeURIComponent).join('/')}`;
  const targetUrl = new URL(`${endpoint}${encodedPath}`);

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body || '');

  const headers: Record<string, string> = {
    host: targetUrl.host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) headers['content-type'] = contentType;

  const sortedKeys = Object.keys(headers).sort();
  const canonicalHeaders = sortedKeys.map((k) => `${k}:${headers[k]}\n`).join('');
  const signedHeaders = sortedKeys.join(';');
  const canonicalRequest = `${method}\n${targetUrl.pathname}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${sha256Hex(canonicalRequest)}`;

  const kDate = hmac(`AWS4${env.s3.secretAccessKey()}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  return fetch(targetUrl.toString(), {
    method,
    headers: {
      ...headers,
      Authorization: `AWS4-HMAC-SHA256 Credential=${env.s3.accessKeyId()}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
    body: body ? new Uint8Array(body) : undefined,
  });
}

export function getMediaCachePath(s3Key: string): string | null {
  const mediaDir = path.resolve(process.cwd(), 'cache', 'media');
  if (!fs.existsSync(mediaDir)) fs.mkdirSync(mediaDir, { recursive: true });
  const safeName = s3Key.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  if (!safeName || safeName === '.' || safeName === '..') return null;
  const resolved = path.resolve(mediaDir, safeName);
  if (!resolved.startsWith(mediaDir + path.sep)) return null;
  return resolved;
}

export function extractS3KeyFromMediaRef(urlOrKey?: string | null): string | null {
  const raw = String(urlOrKey || '').trim();
  if (!raw || raw.startsWith('data:') || raw.startsWith('blob:')) return null;
  if (!raw.includes('://') && !raw.startsWith('/')) {
    return raw;
  }
  try {
    const u = new URL(raw, 'https://anticeil.com');
    const marker = '/community/media/';
    const idx = u.pathname.indexOf(marker);
    if (idx >= 0) {
      return decodeURIComponent(u.pathname.slice(idx + marker.length));
    }
    const cdn = env.s3.publicUrl();
    if (cdn && raw.startsWith(cdn)) {
      return raw.slice(cdn.length).replace(/^\/+/, '');
    }
  } catch {}
  return null;
}

export async function deleteStoredMediaObject(s3Key: string): Promise<void> {
  if (!s3Key) return;
  if (isS3Configured()) {
    try {
      const res = await signAndSendS3('DELETE', s3Key);
      if (!res.ok && res.status !== 404) {
        throw new Error(`R2 DELETE failed with status ${res.status}`);
      }
    } catch (err) {
      throw err;
    }
  }
  const localPath = getMediaCachePath(s3Key);
  if (localPath && fs.existsSync(localPath)) {
    try {
      fs.unlinkSync(localPath);
    } catch {}
  }
}
