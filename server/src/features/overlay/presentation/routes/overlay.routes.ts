import type { FastifyPluginAsync } from 'fastify';
import { getReqUserId } from '../../../../core/infrastructure/db';
import {
  createOverlayReport,
  getUserOverlayReports,
} from '../../data/repositories/overlay-repository';

export {
  createOverlayReport,
  ensureOverlaySchema,
  getUserOverlayReports,
} from '../../data/repositories/overlay-repository';
export type { OverlayReportRecord } from '../../domain/entities/overlay.types';

export const overlayRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/users', '/api/v1/users'];

  for (const prefix of prefixes) {
    app.get(`${prefix}/me/overlay/reports`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user' || userId === 'me') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      try {
        const reports = await getUserOverlayReports(userId);
        return reply.send({ reports });
      } catch (err) {
        req.log.error({ err }, '[Overlay] Failed to load reports');
        return reply.status(500).send({ message: 'Failed to load overlay reports' });
      }
    });

    app.post(`${prefix}/me/overlay/reports`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user' || userId === 'me') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      const body = ((req as any).body || {}) as {
        category?: string;
        title?: string;
        description?: string;
        diagnostics?: Record<string, unknown>;
      };
      if (!String(body.description || '').trim()) {
        return reply.status(400).send({ message: 'Deskripsi masalah overlay harus diisi' });
      }
      try {
        const report = await createOverlayReport(userId, body);
        return reply.status(201).send({ success: true, report });
      } catch (err) {
        req.log.error({ err }, '[Overlay] Failed to submit report');
        return reply.status(500).send({ message: 'Failed to save overlay report' });
      }
    });
  }
};
