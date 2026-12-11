import type { FastifyInstance } from 'fastify';
import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet, requireAuthUserId, resolveAllowedRedirectUrl } from '../../../../core/infrastructure/db';
import { mayarService } from '../../data/repositories/mayar.service';
import {
  BUILTIN_SHOP_CATALOG,
  fulfillBillingOrder,
  isDewOnlyShopItem,
  loadUserDewBalance,
  recordBillingTransaction,
  resolveOrderPricingAndMeta,
} from '../../data/repositories/order.service';

export function registerMayarRoutes(app: FastifyInstance, prefix: string): void {
  app.post(`${prefix}/mayar-checkout`, async (req, reply) => {
    if (!mayarService.isConfigured()) {
      return reply.send({ configured: false, paymentUrl: '', orderId: '' });
    }

    const body = ((req as any).body || {}) as Record<string, any>;
    if (body.isShop || body.itemId) {
      const storedItems = await kvGet<any[]>('community_shop_items', []);
      const targetItem =
        (Array.isArray(storedItems) ? storedItems : []).find((i) => i?.id === body.itemId) ||
        (body.itemId ? BUILTIN_SHOP_CATALOG[String(body.itemId)] : undefined);
      if (body.allowDew === true || isDewOnlyShopItem(targetItem)) {
        return reply.status(400).send({
          configured: true,
          paymentUrl: '',
          orderId: '',
          error: 'DEW_ONLY_ITEM',
          message: 'Item Toko Dew hanya dapat dibeli menggunakan saldo Dew, bukan uang asli.',
        });
      }
    }

    let meta: Awaited<ReturnType<typeof resolveOrderPricingAndMeta>>;
    try {
      meta = await resolveOrderPricingAndMeta(req);
    } catch (err: any) {
      const msg = String(err?.message || 'ITEM_INVALID');
      const statusCode = msg.includes('AUTHENTICATION_REQUIRED')
        ? 401
        : msg.includes('FAMILY_SPENDING_CAP_EXCEEDED')
        ? 403
        : 400;
      return reply.status(statusCode).send({
        configured: true,
        paymentUrl: '',
        orderId: '',
        error: msg.includes('FAMILY_SPENDING_CAP_EXCEEDED') ? 'FAMILY_SPENDING_CAP_EXCEEDED' : msg,
        message: msg.replace(/^(FAMILY_SPENDING_CAP_EXCEEDED|AUTHENTICATION_REQUIRED):\s*/, '') || 'Item tidak valid untuk checkout.',
      });
    }
    const reqOrigin = req.headers?.origin && env.isAllowedOrigin(String(req.headers.origin)) ? String(req.headers.origin) : env.frontendUrl;
    const redirectUrl = resolveAllowedRedirectUrl(
      body.redirectUrl,
      `/?mayarOrder=${encodeURIComponent(meta.orderId)}`
    ) || `${reqOrigin.replace(/\/+$/, '')}/?mayarOrder=${encodeURIComponent(meta.orderId)}`;

    try {
      const paymentLink = await mayarService.createPaymentLink({
        name: meta.userName,
        email: meta.userEmail,
        amount: meta.grossAmount,
        redirectUrl,
        description: `${meta.itemName} (${meta.orderId})`,
      });

      await recordBillingTransaction({
        id: meta.orderId,
        userId: meta.currentUserId,
        planId: meta.planId,
        description: meta.itemName,
        amount: meta.grossAmount,
        currency: 'IDR',
        status: 'pending',
        snapToken: `mayar_${paymentLink.id}`,
        paymentType: 'mayar',
        gateway: 'mayar',
        paymentUrl: paymentLink.link,
      });

      await kvSet(`mayar_order_${meta.orderId}`, {
        ...meta,
        paymentId: paymentLink.id,
        paymentUrl: paymentLink.link,
      });
      await kvSet(`mayar_payment_${paymentLink.id}`, { orderId: meta.orderId });

      return reply.send({
        configured: true,
        paymentId: paymentLink.id,
        paymentUrl: paymentLink.link,
        orderId: meta.orderId,
      });
    } catch (err: any) {
      req.log.error({ err }, '[Mayar] Failed to create payment link');
      return reply.send({
        configured: true,
        paymentUrl: '',
        orderId: meta.orderId,
        error: err?.message || 'Gagal membuat link pembayaran Mayar',
      });
    }
  });

  app.post(`${prefix}/mayar-verify`, async (req, reply) => {
    const authUserId = requireAuthUserId(req, reply);
    if (!authUserId) return;
    const { orderId, paymentId } = ((req as any).body || {}) as Record<string, any>;
    let resolvedOrderId = orderId as string | undefined;

    if (!resolvedOrderId && paymentId) {
      const map = await kvGet<{ orderId?: string }>(`mayar_payment_${paymentId}`, {});
      resolvedOrderId = map?.orderId;
    }
    if (!resolvedOrderId) {
      return reply.status(400).send({ success: false, message: 'orderId atau paymentId wajib diisi' });
    }

    const cached = await kvGet<any>(`mayar_order_${resolvedOrderId}`, null);
    let resolvedPaymentId = paymentId || cached?.paymentId;
    let planId = cached?.planId || 'nectar_boost';
    let targetUserId = cached?.currentUserId || authUserId;
    let itemDesc = cached?.itemName || '';

    try {
      const txRows = await dbQuery<any>(
        'SELECT user_id, plan_id, description, status, snap_token FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1',
        [resolvedOrderId]
      );
      if (txRows[0]) {
        if (!resolvedPaymentId && typeof txRows[0].snap_token === 'string' && txRows[0].snap_token.startsWith('mayar_')) {
          resolvedPaymentId = txRows[0].snap_token.replace(/^mayar_/, '');
        }
        if (txRows[0].user_id) targetUserId = txRows[0].user_id;
        if (txRows[0].plan_id) planId = txRows[0].plan_id;
        if (txRows[0].description) itemDesc = txRows[0].description;
        if (targetUserId !== authUserId) {
          return reply.status(403).send({ success: false, message: 'Anda tidak memiliki akses ke pesanan ini.' });
        }
        if (txRows[0].status === 'settlement') {
          const credited = await kvGet<{ dewGranted?: number } | null>(`mayar_dew_credited_${resolvedOrderId}`, null);
          const newBalance = await loadUserDewBalance(targetUserId);
          return reply.send({
            success: true,
            status: 'settlement',
            plan: planId,
            dewGranted: credited?.dewGranted || 0,
            newBalance,
            message: 'Pembayaran Mayar sudah terverifikasi!',
          });
        }
      }
    } catch {}

    if (targetUserId !== authUserId) {
      return reply.status(403).send({ success: false, message: 'Anda tidak memiliki akses ke pesanan ini.' });
    }
    if (!mayarService.isConfigured() || !resolvedPaymentId) {
      return reply.send({ success: false, status: 'pending', message: 'Pembayaran Mayar belum selesai' });
    }

    try {
      const statusInfo = await mayarService.getPaymentStatus(resolvedPaymentId);
      if (!statusInfo.isPaid) {
        return reply.send({
          success: false,
          status: statusInfo.status || 'pending',
          message: 'Pembayaran Mayar belum selesai.',
        });
      }

      const result = await fulfillBillingOrder({
        orderId: resolvedOrderId,
        planId,
        targetUserId,
        itemDesc,
        paymentType: 'mayar',
        gateway: 'mayar',
        cycle: cached?.cycle,
        isGift: cached?.isGiftOrder || resolvedOrderId.includes('-GFT-'),
        isShop: cached?.isShopOrder || resolvedOrderId.includes('-SHP-'),
        itemId: cached?.itemId,
        isBoost: cached?.isBoostOrder || resolvedOrderId.includes('-BST-'),
        count: cached?.count || 1,
      });
      return reply.send(result);
    } catch (err: any) {
      return reply.send({
        success: false,
        status: 'pending',
        message: err?.message || 'Gagal memverifikasi pembayaran Mayar',
      });
    }
  });

  app.all(`${prefix}/mayar-webhook`, async (req, reply) => {
    if (!mayarService.verifyWebhookToken(req)) {
      return reply.status(401).send({ ok: false, message: 'Invalid Mayar webhook token' });
    }

    const payload = ((req as any).body || {}) as Record<string, any>;
    const event = String(payload?.event || '').toLowerCase();
    const data = payload?.data || payload;
    const status = String(data?.status || '').toLowerCase();
    const isPaid = event === 'payment.received' || status === 'paid' || status === 'settled' || status === 'success';
    if (!isPaid) return reply.send({ ok: true, ignored: true });

    const paymentId = data?.productId || data?.paymentLinkId || data?.id;
    let orderId: string | undefined;
    if (paymentId) {
      const map = await kvGet<{ orderId?: string }>(`mayar_payment_${paymentId}`, {});
      orderId = map?.orderId;
    }
    if (!orderId && typeof data?.productDescription === 'string') {
      const match = data.productDescription.match(/AC-[A-Z0-9-]+|ATC-\d+-[A-Z0-9]+/);
      if (match) orderId = match[0];
    }
    if (!orderId) return reply.send({ ok: true, matched: false });

    const cached = await kvGet<any>(`mayar_order_${orderId}`, null);
    let targetUserId = cached?.currentUserId || '';
    let planId = cached?.planId || 'nectar_boost';
    let itemDesc = cached?.itemName || '';
    let expectedAmount = Number(cached?.grossAmount || 0);
    try {
      const txRows = await dbQuery<any>(
        'SELECT user_id, plan_id, description, amount FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1',
        [orderId]
      );
      if (txRows[0]) {
        if (txRows[0].user_id) targetUserId = txRows[0].user_id;
        if (txRows[0].plan_id) planId = txRows[0].plan_id;
        if (txRows[0].description) itemDesc = txRows[0].description;
        if (txRows[0].amount) expectedAmount = Number(txRows[0].amount);
      }
    } catch {}
    if (!targetUserId || targetUserId === 'me') {
      return reply.status(400).send({ ok: false, message: 'Order owner not found' });
    }
    const paidAmount = Number(data?.amount || data?.nominal || 0);
    if (expectedAmount > 0 && paidAmount > 0 && Math.round(paidAmount) < Math.round(expectedAmount)) {
      return reply.status(400).send({ ok: false, message: 'Payment amount mismatch' });
    }

    await fulfillBillingOrder({
      orderId,
      planId,
      targetUserId,
      itemDesc,
      paymentType: 'mayar',
      gateway: 'mayar',
      cycle: cached?.cycle,
      isGift: cached?.isGiftOrder || orderId.includes('-GFT-'),
      isShop: cached?.isShopOrder || orderId.includes('-SHP-'),
      itemId: cached?.itemId,
      isBoost: cached?.isBoostOrder || orderId.includes('-BST-'),
      count: cached?.count || 1,
    });

    return reply.send({ ok: true, matched: true, orderId });
  });
}
