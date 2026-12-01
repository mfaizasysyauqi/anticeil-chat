import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';
import { dbQuery, getReqUserId, kvGet, kvSet } from '../../infrastructure/db';
import { mayarService } from './mayar.service';
import {
  BUILTIN_SHOP_CATALOG,
  fulfillBillingOrder,
  isDewOnlyShopItem,
  resolveOrderPricingAndMeta,
} from './order.service';

export const billingRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/billing', '/api/v1/billing'];

  for (const prefix of prefixes) {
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

      const meta = await resolveOrderPricingAndMeta(req);
      const origin = String(req.headers?.origin || env.frontendUrl).replace(/\/+$/, '');
      const redirectUrl = body.redirectUrl || `${origin}/?mayarOrder=${encodeURIComponent(meta.orderId)}`;

      try {
        const paymentLink = await mayarService.createPaymentLink({
          name: meta.userName,
          email: meta.userEmail,
          amount: meta.grossAmount,
          redirectUrl,
          description: `${meta.itemName} (${meta.orderId})`,
        });

        try {
          await dbQuery(
            `INSERT INTO anticeil_billing_transactions (id, user_id, plan_id, description, amount, currency, status, snap_token, payment_type)
             VALUES ($1, $2, $3, $4, $5, 'IDR', 'pending', $6, 'mayar')
             ON CONFLICT (id) DO UPDATE SET snap_token = $6, updated_at = NOW()`,
            [meta.orderId, meta.currentUserId, meta.planId, meta.itemName, meta.grossAmount, `mayar_${paymentLink.id}`]
          );
        } catch {}

        await kvSet(`mayar_order_${meta.orderId}`, { ...meta, paymentId: paymentLink.id });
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
      let targetUserId = cached?.currentUserId || getReqUserId(req);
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
          if (txRows[0].status === 'settlement') {
            const credited = await kvGet<{ dewGranted?: number } | null>(`mayar_dew_credited_${resolvedOrderId}`, null);
            const bal = await kvGet<any>(`community_shop_balance_${targetUserId}`, null);
            const currentDew = typeof bal?.dew === 'number' ? bal.dew : typeof bal?.orbs === 'number' ? bal.orbs : undefined;
            return reply.send({
              success: true,
              status: 'settlement',
              plan: planId,
              dewGranted: credited?.dewGranted || 0,
              newBalance:
                typeof currentDew === 'number'
                  ? { dew: currentDew, orbs: currentDew, currencyCode: bal?.currencyCode || 'IDR' }
                  : undefined,
              message: 'Pembayaran Mayar sudah terverifikasi!',
            });
          }
        }
      } catch {}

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
      await fulfillBillingOrder({
        orderId,
        planId: cached?.planId || 'nectar_boost',
        targetUserId: cached?.currentUserId || 'me',
        itemDesc: cached?.itemName || '',
        paymentType: 'mayar',
        isGift: cached?.isGiftOrder || orderId.includes('-GFT-'),
        isShop: cached?.isShopOrder || orderId.includes('-SHP-'),
        itemId: cached?.itemId,
        isBoost: cached?.isBoostOrder || orderId.includes('-BST-'),
        count: cached?.count || 1,
      });

      return reply.send({ ok: true, matched: true, orderId });
    });
  }
};
