import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../../../core/config/env';
import { dbQuery, getReqUserId, requireAuthUserId } from '../../../../core/infrastructure/db';
import { getEffectiveUserPlan, getMaxUploadBytesForPlan } from '../../../billing/data/repositories/order.plans.service';
import {
  getActivePauseMaps,
  getMediaRetentionInfo,
  MEDIA_RETENTION_SECONDS,
  registerMediaRetention,
} from '../../data/repositories/retention.service';

const MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  apng: 'image/apng',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  pdf: 'application/pdf',
};

export {
  isS3Configured,
  signAndSendS3,
  getMediaCachePath,
  extractS3KeyFromMediaRef,
  deleteStoredMediaObject,
} from '../../data/repositories/media-storage';
import {
  isS3Configured,
  signAndSendS3,
  getMediaCachePath,
  extractS3KeyFromMediaRef,
  deleteStoredMediaObject,
} from '../../data/repositories/media-storage';

export const uploadRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/community', '/api/v1/community', '/v1/colony', '/api/v1/colony'];

  for (const prefix of prefixes) {
    app.get(`${prefix}/media/retention-status`, async (req) => {
      const userId = getReqUserId(req);
      const colonyId = String((req.query as any)?.colonyId || '').trim();
      const { activePersonalUsers, boostedColonies } = await getActivePauseMaps();
      return {
        graceDays: Math.round(MEDIA_RETENTION_SECONDS / 86400),
        personalPaused: Boolean(userId && userId !== 'default-user' && activePersonalUsers.has(userId)),
        colonyPaused: Boolean(colonyId && boostedColonies.has(colonyId)),
      };
    });

    app.post(`${prefix}/upload`, async (req, reply) => {
      const authUserId = requireAuthUserId(req, reply);
      if (!authUserId) return;

      const {
        filename,
        mimeType,
        base64,
        scope,
        colonyId,
        channelId,
        messageId,
      } = ((req as any).body || {}) as {
        filename?: string;
        mimeType?: string;
        base64?: string;
        scope?: 'personal' | 'colony' | 'asset';
        colonyId?: string;
        channelId?: string;
        messageId?: string;
      };
      if (!filename || !base64) {
        return reply.status(400).send({ error: 'filename dan base64 wajib diisi' });
      }

      const pureBase64 = base64.includes(',') ? base64.split(',')[1] : base64;
      const buffer = Buffer.from(pureBase64, 'base64');

      const effectivePlan = await getEffectiveUserPlan(authUserId);
      let colonyBoostTier = 0;
      if (colonyId && colonyId !== 'anticeil') {
        try {
          const hubRows = await dbQuery<{ boost_tier: number }>(
            'SELECT boost_tier FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
            [colonyId]
          );
          colonyBoostTier = Number(hubRows[0]?.boost_tier || 0);
        } catch {}
      }
      const maxAllowedBytes = getMaxUploadBytesForPlan(effectivePlan, colonyBoostTier);
      if (buffer.length > maxAllowedBytes) {
        const limitMb = Math.round(maxAllowedBytes / (1024 * 1024));
        return reply.status(413).send({
          error: 'FILE_TOO_LARGE',
          maxBytes: maxAllowedBytes,
          message: `Ukuran file melebihi batas paket Anda (${limitMb}MB). Upgrade ke Nectar/Royal atau Boost Colony untuk batas lebih besar.`,
        });
      }

      const cleanName = filename.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '') || 'file.bin';
      const baseKey = `community/media/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${cleanName}`;
      const prefixDir = env.s3.keyPrefix();
      const s3Key = prefixDir ? `${prefixDir}/${baseKey}` : baseKey;

      const hdrOrigin = String(req.headers?.origin || '').trim().replace(/\/+$/, '');
      const fwdHost = req.headers?.['x-forwarded-host']
        ? `${req.headers['x-forwarded-proto'] === 'http' ? 'http' : 'https'}://${String(req.headers['x-forwarded-host']).split(',')[0].trim()}`
        : '';
      const reqOrigin =
        (hdrOrigin && env.isAllowedOrigin(hdrOrigin) ? hdrOrigin : '') ||
        (fwdHost && env.isAllowedOrigin(fwdHost) ? fwdHost : '') ||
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
        const localPath = getMediaCachePath(s3Key);
        if (!localPath) {
          return reply.status(400).send({ error: 'Invalid upload filename' });
        }
        fs.writeFileSync(localPath, buffer);
        url = `${reqOrigin}/api/v1/community/media/${encodeURIComponent(s3Key)}`;
      }

      let retentionMeta: { retentionPaused?: boolean; expiresAt?: string | null } = {};
      if (scope === 'personal' || scope === 'colony') {
        const resolvedScope =
          scope === 'colony' && colonyId && colonyId !== 'anticeil' ? 'colony' : 'personal';
        try {
          const rec = await registerMediaRetention({
            s3Key,
            scope: resolvedScope,
            ownerId: authUserId && authUserId !== 'default-user' ? authUserId : null,
            colonyId: resolvedScope === 'colony' ? colonyId || null : null,
            channelId: channelId || null,
            messageId: messageId || null,
            mimeType: mimeType || null,
            sizeBytes: buffer.length,
          });
          if (rec) {
            retentionMeta = {
              retentionPaused: rec.retentionPaused,
              expiresAt: rec.expiresAt,
            };
          }
        } catch {}
      }

      return {
        url,
        s3Key,
        filename,
        size: buffer.length,
        uploadedAt: new Date().toISOString(),
        ...retentionMeta,
      };
    });

    app.get(`${prefix}/media/:s3Key`, async (req, reply) => {
      const { s3Key } = (req.params as { s3Key: string }) || {};
      let decodedKey = '';
      try {
        decodedKey = decodeURIComponent(s3Key || '');
      } catch {
        return reply.status(400).send({ error: 'Invalid media key' });
      }
      if (
        !decodedKey ||
        decodedKey.includes('\0') ||
        decodedKey.split(/[/\\]/).some((seg) => seg === '..' || seg === '.')
      ) {
        return reply.status(400).send({ error: 'Invalid media key' });
      }

      // Check if marked expired/deleted in retention ledger
      try {
        const retentionInfo = await getMediaRetentionInfo(decodedKey);
        if (retentionInfo?.deletedAt) {
          return reply.status(410).send({
            error: 'MEDIA_EXPIRED',
            message: 'Media telah kedaluwarsa dan dihapus dari server setelah masa retensi 3 bulan berakhir.',
            expiredAt: retentionInfo.expiredAt || retentionInfo.deletedAt,
          });
        }
      } catch {}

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
        if (localPath && fs.existsSync(localPath)) {
          fileBuffer = fs.readFileSync(localPath);
        }
      }

      if (!fileBuffer) {
        return reply.status(404).send({ error: 'File not found in storage' });
      }

      const ext = decodedKey.split('.').pop()?.toLowerCase() || '';
      const contentType = MIME_MAP[ext] || 'application/octet-stream';
      const mustDownload = ext === 'svg' || ext === 'html' || ext === 'htm' || ext === 'xml';
      reply
        .header('Content-Type', contentType)
        .header('X-Content-Type-Options', 'nosniff')
        .header('Content-Security-Policy', "default-src 'none'; sandbox")
        .header('Cache-Control', 'public, max-age=31536000, immutable');
      if (mustDownload) {
        reply.header('Content-Disposition', `attachment; filename="media.${ext}"`);
      }
      return reply.send(fileBuffer);
    });
  }
};
