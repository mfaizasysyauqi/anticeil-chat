import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';

const MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  pdf: 'application/pdf',
};

function isS3Configured(): boolean {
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

async function signAndSendS3(
  method: 'GET' | 'PUT',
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

function getMediaCachePath(s3Key: string): string {
  const mediaDir = path.resolve(process.cwd(), 'cache', 'media');
  if (!fs.existsSync(mediaDir)) fs.mkdirSync(mediaDir, { recursive: true });
  return path.join(mediaDir, s3Key.replace(/[/\\]/g, '_'));
}

export const uploadRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/community', '/api/v1/community'];

  for (const prefix of prefixes) {
    app.post(`${prefix}/upload`, async (req, reply) => {
      const { filename, mimeType, base64 } = ((req as any).body || {}) as {
        filename?: string;
        mimeType?: string;
        base64?: string;
      };
      if (!filename || !base64) {
        return reply.status(400).send({ error: 'filename dan base64 wajib diisi' });
      }

      const pureBase64 = base64.includes(',') ? base64.split(',')[1] : base64;
      const buffer = Buffer.from(pureBase64, 'base64');
      const cleanName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
      const s3Key = `community/media/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${cleanName}`;

      const reqOrigin =
        String(req.headers?.origin || '').replace(/\/+$/, '') ||
        (req.headers?.['x-forwarded-host']
          ? `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers['x-forwarded-host']}`
          : '') ||
        env.frontendUrl;

      let url: string | null = null;
      if (isS3Configured()) {
        try {
          const s3Res = await signAndSendS3('PUT', s3Key, buffer, mimeType || 'application/octet-stream');
          if (s3Res.ok) {
            const customCdn = env.s3.publicUrl();
            url = customCdn
              ? `${customCdn}/${s3Key}`
              : `${reqOrigin}/api/v1/community/media/${encodeURIComponent(s3Key)}`;
          }
        } catch (err) {
          req.log.warn({ err, s3Key }, '[Media] R2 upload failed, using local disk cache');
        }
      }

      if (!url) {
        fs.writeFileSync(getMediaCachePath(s3Key), buffer);
        url = `${reqOrigin}/api/v1/community/media/${encodeURIComponent(s3Key)}`;
      }

      return { url, s3Key, filename, size: buffer.length };
    });

    app.get(`${prefix}/media/:s3Key`, async (req, reply) => {
      const { s3Key } = (req.params as { s3Key: string }) || {};
      const decodedKey = decodeURIComponent(s3Key || '');
      let fileBuffer: Buffer | null = null;

      if (isS3Configured()) {
        try {
          const s3Res = await signAndSendS3('GET', decodedKey);
          if (s3Res.ok) {
            fileBuffer = Buffer.from(await s3Res.arrayBuffer());
          }
        } catch {}
      }

      if (!fileBuffer) {
        const localPath = getMediaCachePath(decodedKey);
        if (fs.existsSync(localPath)) {
          fileBuffer = fs.readFileSync(localPath);
        }
      }

      if (!fileBuffer) {
        return reply.status(404).send({ error: 'File not found in storage' });
      }

      const ext = decodedKey.split('.').pop()?.toLowerCase() || '';
      const contentType = MIME_MAP[ext] || 'application/octet-stream';
      return reply
        .header('Content-Type', contentType)
        .header('Cache-Control', 'public, max-age=31536000, immutable')
        .send(fileBuffer);
    });
  }
};
