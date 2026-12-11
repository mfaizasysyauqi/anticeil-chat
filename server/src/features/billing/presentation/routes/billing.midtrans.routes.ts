import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import { dbQuery, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { fulfillBillingOrder, recordBillingTransaction, resolveOrderPricingAndMeta, updateBillingTransactionStatus } from '../../data/repositories/order.service';
import { checkMidtransOrderStatus, getMidtransConfig, inferOrderFlags } from '../../data/repositories/billing.gateway';

export function registerMidtransRoutes(app: FastifyInstance, prefix: string): void {
  app.post(`${prefix}/midtrans-token`, async (req, reply) => {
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
        error: msg.includes('FAMILY_SPENDING_CAP_EXCEEDED') ? 'FAMILY_SPENDING_CAP_EXCEEDED' : msg,
        message: msg.replace(/^(FAMILY_SPENDING_CAP_EXCEEDED|AUTHENTICATION_REQUIRED):\s*/, '') || 'Item tidak valid untuk checkout.',
      });
    }

    const { serverKey, clientKey, isProduction } = getMidtransConfig();
    if (!serverKey) {
      return reply.status(503).send({
        configured: false,
        error: 'MIDTRANS_NOT_CONFIGURED',
        message: 'Payment gateway belum dikonfigurasi di server.',
      });
    }
    const auth = Buffer.from(`${serverKey}:`).toString('base64');
    const endpoint = isProduction
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          transaction_details: { order_id: meta.orderId, gross_amount: meta.grossAmount },
          customer_details: { first_name: meta.userName, email: meta.userEmail },
          item_details: [{ id: meta.planId, price: meta.grossAmount, quantity: 1, name: meta.itemName }],
        }),
      });
      const data = (await res.json()) as any;
      if (!res.ok || !data?.token) {
        return reply.status(502).send({ error: data?.error_messages?.[0] || 'Gagal membuat token pembayaran Midtrans' });
      }

      await recordBillingTransaction({
        id: meta.orderId,
        userId: meta.currentUserId,
        planId: meta.planId,
        description: meta.itemName,
        amount: meta.grossAmount,
        currency: 'IDR',
        status: 'pending',
        snapToken: data.token,
        paymentType: 'midtrans',
        gateway: 'midtrans',
        paymentUrl: data.redirect_url || null,
      });

      await kvSet(`midtrans_order_${meta.orderId}`, meta);
      return reply.send({
        snapToken: data.token,
        redirectUrl: data.redirect_url,
        orderId: meta.orderId,
        clientKey,
      });
    } catch (err: any) {
      return reply.status(500).send({ error: err?.message || 'Gagal menghubungi Midtrans' });
    }
  });

  app.post(`${prefix}/midtrans-verify`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { orderId } = ((req as any).body || {}) as Record<string, any>;
    if (!orderId) {
      return reply.status(400).send({ success: false, message: 'orderId diperlukan' });
    }
    const midtrans = await checkMidtransOrderStatus(orderId);
    if (!midtrans.configured) {
      return reply.status(503).send({ success: false, message: 'Midtrans payment gateway belum dikonfigurasi.' });
    }

    const cached = await kvGet<any>(`midtrans_order_${orderId}`, null);
    let targetUserId = cached?.currentUserId || userId;
    let dbPlanId = cached?.planId || '';
    let itemDesc = cached?.itemName || '';

    try {
      const txRows = await dbQuery<any>(
        'SELECT user_id, plan_id, description FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1',
        [orderId]
      );
      if (txRows[0]) {
        if (txRows[0].user_id) targetUserId = txRows[0].user_id;
        if (txRows[0].plan_id) dbPlanId = txRows[0].plan_id;
        if (txRows[0].description) itemDesc = txRows[0].description;
      }
    } catch {}
    if (targetUserId !== userId) {
      return reply.status(403).send({ success: false, message: 'Anda tidak memiliki akses ke pesanan ini.' });
    }

    const flags = inferOrderFlags(orderId, dbPlanId);

    if (midtrans.isPaid) {
      const result = await fulfillBillingOrder({
        orderId,
        planId: flags.planId,
        targetUserId,
        itemDesc,
        paymentType: midtrans.paymentType,
        gateway: 'midtrans',
        cycle: cached?.cycle,
        isGift: cached?.isGiftOrder ?? flags.isGift,
        isShop: cached?.isShopOrder ?? flags.isShop,
        itemId: cached?.itemId,
        isBoost: cached?.isBoostOrder ?? flags.isBoost,
        count: cached?.count ?? flags.count,
      });
      return reply.send(result);
    }

    if (midtrans.isFailed) {
      await updateBillingTransactionStatus({
        orderId,
        targetUserId,
        status: 'failed',
        paymentType: midtrans.paymentType,
        gateway: 'midtrans',
      });
    }

    return reply.send({
      success: false,
      status: midtrans.txStatus || 'unknown',
      message: midtrans.statusMessage || 'Pembayaran belum diselesaikan',
    });
  });

  const midtransWebhookHandler = async (req: any, reply: any) => {
    const body = (req.body || {}) as Record<string, any>;
    const orderId = body.order_id as string | undefined;
    if (!orderId) return reply.status(400).send({ ok: false, message: 'Missing order_id' });

    const { serverKey } = getMidtransConfig();
    const incomingSig = String(body.signature_key || '').trim().toLowerCase();
    if (!serverKey || !incomingSig) {
      return reply.status(401).send({ ok: false, message: 'Missing Midtrans signature verification key' });
    }
    const expectedHex = crypto
      .createHash('sha512')
      .update(`${orderId}${body.status_code || ''}${body.gross_amount || ''}${serverKey}`)
      .digest('hex')
      .toLowerCase();
    const expBuf = Buffer.from(expectedHex, 'hex');
    const incBuf = Buffer.from(incomingSig, 'hex');
    if (expBuf.length !== 64 || incBuf.length !== 64 || !crypto.timingSafeEqual(expBuf, incBuf)) {
      return reply.status(401).send({ ok: false, message: 'Invalid Midtrans signature' });
    }

    const txStatus = String(body.transaction_status || '').toLowerCase();
    const fraudStatus = String(body.fraud_status || '').toLowerCase();
    const isPaid = txStatus === 'settlement' || (txStatus === 'capture' && fraudStatus === 'accept');
    const isFailed = txStatus === 'expire' || txStatus === 'cancel' || txStatus === 'deny' || txStatus === 'failure';

    const cached = await kvGet<any>(`midtrans_order_${orderId}`, null);
    let targetUserId = cached?.currentUserId || '';
    let dbPlanId = cached?.planId || '';
    let itemDesc = cached?.itemName || '';
    let expectedAmount = Number(cached?.grossAmount || 0);

    try {
      const txRows = await dbQuery<any>(
        'SELECT user_id, plan_id, description, amount FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1',
        [orderId]
      );
      if (txRows[0]) {
        if (txRows[0].user_id) targetUserId = txRows[0].user_id;
        if (txRows[0].plan_id) dbPlanId = txRows[0].plan_id;
        if (txRows[0].description) itemDesc = txRows[0].description;
        if (txRows[0].amount) expectedAmount = Number(txRows[0].amount);
      }
    } catch {}

    if (!targetUserId || targetUserId === 'me') {
      return reply.status(400).send({ ok: false, message: 'Order owner not found' });
    }
    const paidAmount = Number(body.gross_amount || 0);
    if (expectedAmount > 0 && Number.isFinite(paidAmount) && Math.round(paidAmount) < Math.round(expectedAmount)) {
      return reply.status(400).send({ ok: false, message: 'Payment amount mismatch' });
    }

    const flags = inferOrderFlags(orderId, dbPlanId);

    if (isPaid) {
      await fulfillBillingOrder({
        orderId,
        planId: flags.planId,
        targetUserId,
        itemDesc,
        paymentType: body.payment_type || 'midtrans',
        gateway: 'midtrans',
        cycle: cached?.cycle,
        isGift: cached?.isGiftOrder ?? flags.isGift,
        isShop: cached?.isShopOrder ?? flags.isShop,
        itemId: cached?.itemId,
        isBoost: cached?.isBoostOrder ?? flags.isBoost,
        count: cached?.count ?? flags.count,
      });
    } else if (isFailed) {
      await updateBillingTransactionStatus({
        orderId,
        targetUserId,
        status: 'failed',
        paymentType: body.payment_type || 'midtrans',
        gateway: 'midtrans',
      });
    }

    return reply.send({ status: 'ok' });
  };

  app.all(`${prefix}/midtrans-notification`, midtransWebhookHandler);
  app.all(`${prefix}/midtrans-webhook`, midtransWebhookHandler);
}
