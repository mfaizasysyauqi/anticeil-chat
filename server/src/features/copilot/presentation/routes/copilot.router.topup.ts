import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import {
  getDbUserProfile,
  kvGet,
  kvSet,
  requireAuthUserId,
  resolveAllowedRedirectUrl,
} from '../../../../core/infrastructure/db';
import { mayarService } from '../../../billing/data/repositories/mayar.service';
import { buildCopilotEntitlementState, COPILOT_DEW_PACKS, creditCopilotDewSeconds } from '../../data/repositories/copilot-entitlement.service';

export function registerCopilotTopupRoutes(app: FastifyInstance, prefix: string): void {
  app.post(`${prefix}/v1/copilot/topup/checkout`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body || {}) as { packId?: string; redirectUrl?: string };
    const pack = COPILOT_DEW_PACKS[String(body.packId || '')];
    if (!pack) {
      return reply.status(400).send({ ok: false, message: 'Paket Dew tidak ditemukan.' });
    }
    const state = await buildCopilotEntitlementState(userId);
    const amountIdr =
      state.paygDiscountPct > 0
        ? Math.round((pack.priceIdr * (100 - state.paygDiscountPct)) / 100)
        : pack.priceIdr;

    const orderId = `COPDEW-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const profile = await getDbUserProfile(userId);
    const userName = profile?.name || 'Anticeil Member';
    const userEmail = profile?.email || `${userId}@anticeil.local`;

    if (!mayarService.isConfigured()) {
      return reply.send({ ok: false, configured: false, gateway: 'mayar', orderId, message: 'Mayar gateway belum dikonfigurasi.' });
    }
    const redirectUrl = resolveAllowedRedirectUrl(
      body.redirectUrl,
      `/?copilotTopupOrder=${encodeURIComponent(orderId)}`
    );
    const link = await mayarService.createPaymentLink({
      name: userName,
      email: userEmail,
      amount: amountIdr,
      redirectUrl,
      description: `${pack.name} (${orderId})`,
    });
    await kvSet(`copilot_topup_order_${orderId}`, {
      orderId,
      userId,
      packId: pack.id,
      dewAmount: pack.dewAmount,
      amountIdr,
      gateway: 'mayar',
      paymentId: link.id,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    return reply.send({
      ok: true,
      configured: true,
      gateway: 'mayar',
      orderId,
      paymentId: link.id,
      paymentUrl: link.link,
      amountIdr,
      dewAmount: pack.dewAmount,
    });
  });

  app.post(`${prefix}/v1/copilot/topup/verify`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body || {}) as { orderId?: string; paymentId?: string };
    const orderId = String(body.orderId || '').trim();
    if (!orderId) {
      return reply.status(400).send({ ok: false, message: 'orderId wajib disertakan' });
    }
    const orderRec = await kvGet<any>(`copilot_topup_order_${orderId}`, null);
    if (!orderRec || orderRec.userId !== userId) {
      return reply.status(404).send({ ok: false, message: 'Transaksi top-up tidak ditemukan.' });
    }
    const credited = await kvGet<any>(`copilot_topup_credited_${orderId}`, null);
    if (credited) {
      const state = await buildCopilotEntitlementState(userId);
      return reply.send({ ok: true, status: 'settlement', dewGranted: credited.dewAmount, state });
    }

    let isPaid = false;
    const pid = String(body.paymentId || orderRec.paymentId || '').trim();
    if (pid && mayarService.isConfigured()) {
      const st = await mayarService.getPaymentStatus(pid);
      isPaid = st.isPaid;
    }

    if (!isPaid) {
      return reply.send({ ok: false, status: 'pending', message: 'Pembayaran belum selesai.' });
    }

    await creditCopilotDewSeconds(userId, Number(orderRec.dewAmount || 0));
    await kvSet(`copilot_topup_credited_${orderId}`, {
      dewAmount: Number(orderRec.dewAmount || 0),
      creditedAt: new Date().toISOString(),
    });
    const state = await buildCopilotEntitlementState(userId);
    return reply.send({
      ok: true,
      status: 'settlement',
      dewGranted: Number(orderRec.dewAmount || 0),
      state,
    });
  });
}
