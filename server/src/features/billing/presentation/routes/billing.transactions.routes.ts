import type { FastifyInstance } from 'fastify';
import { kvGet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { mayarService } from '../../data/repositories/mayar.service';
import { fulfillBillingOrder, updateBillingTransactionStatus } from '../../data/repositories/order.service';
import { loadUserTransactions } from '../../data/repositories/billing.state.service';
import { checkMidtransOrderStatus, inferOrderFlags } from '../../data/repositories/billing.gateway';

export function registerTransactionRoutes(app: FastifyInstance, prefix: string): void {
  app.get(`${prefix}/transactions`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const query = ((req.query as any) || {}) as Record<string, string>;
    const list = await loadUserTransactions(userId);
    const cat = (query.category || 'all').toLowerCase();
    const search = (query.search || '').trim().toLowerCase();
    return list.filter((tx) => {
      if (cat !== 'all' && tx.category !== cat) return false;
      if (search) {
        const hay = `${tx.id} ${tx.description} ${tx.paymentMethod} ${tx.gateway} ${tx.invoiceNumber}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });
  });

  app.post(`${prefix}/transactions/:id/verify`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = req.params as { id: string };
    const txs = await loadUserTransactions(userId);
    const tx = txs.find((t) => t.id === id);

    if (!tx) {
      return reply.status(404).send({ success: false, message: 'Transaksi tidak ditemukan.' });
    }
    if (tx.status === 'settlement') {
      return reply.send({ success: true, status: 'settlement', message: 'Transaksi ini sudah lunas & terverifikasi.' });
    }

    const cachedMayar = await kvGet<any>(`mayar_order_${tx.id}`, null);
    const flags = inferOrderFlags(tx.id, tx.planId || cachedMayar?.planId);
    const isMayar = tx.gateway.toLowerCase().includes('mayar') || String(tx.snapToken || '').startsWith('mayar_') || Boolean(cachedMayar);

    if (isMayar) {
      if (!mayarService.isConfigured()) {
        return reply.status(503).send({ success: false, status: tx.status, message: 'Mayar gateway belum dikonfigurasi.' });
      }
      const paymentId =
        cachedMayar?.paymentId ||
        (typeof tx.snapToken === 'string' ? tx.snapToken.replace(/^mayar_/, '') : '');
      if (!paymentId) {
        return reply.send({ success: false, status: 'pending', message: 'ID pembayaran Mayar tidak ditemukan.' });
      }
      const statusInfo = await mayarService.getPaymentStatus(paymentId);
      if (statusInfo.isPaid) {
        return reply.send(
          await fulfillBillingOrder({
            orderId: tx.id,
            planId: cachedMayar?.planId || flags.planId,
            targetUserId: userId,
            itemDesc: tx.description,
            paymentType: 'mayar',
            gateway: 'mayar',
            cycle: cachedMayar?.cycle,
            isGift: cachedMayar?.isGiftOrder ?? flags.isGift,
            isShop: cachedMayar?.isShopOrder ?? flags.isShop,
            itemId: cachedMayar?.itemId,
            isBoost: cachedMayar?.isBoostOrder ?? flags.isBoost,
            count: cachedMayar?.count ?? flags.count,
          })
        );
      }
      if (['expired', 'expire', 'failed', 'canceled', 'cancelled'].includes(statusInfo.status)) {
        await updateBillingTransactionStatus({ orderId: tx.id, targetUserId: userId, status: 'failed' });
        return reply.send({ success: false, status: 'failed', message: `Pembayaran Mayar berstatus ${statusInfo.status}.` });
      }
      return reply.send({
        success: false,
        status: statusInfo.status || 'pending',
        message: 'Pembayaran Mayar belum diselesaikan.',
      });
    }

    const midtrans = await checkMidtransOrderStatus(tx.id);
    if (!midtrans.configured) {
      return reply.status(503).send({ success: false, status: tx.status, message: 'Gateway pembayaran belum dikonfigurasi.' });
    }
    if (midtrans.isPaid) {
      return reply.send(
        await fulfillBillingOrder({
          orderId: tx.id,
          planId: flags.planId,
          targetUserId: userId,
          itemDesc: tx.description,
          paymentType: midtrans.paymentType,
          gateway: 'midtrans',
          isGift: flags.isGift,
          isShop: flags.isShop,
          isBoost: flags.isBoost,
          count: flags.count,
        })
      );
    }
    if (midtrans.isFailed) {
      await updateBillingTransactionStatus({
        orderId: tx.id,
        targetUserId: userId,
        status: 'failed',
        paymentType: midtrans.paymentType,
        gateway: 'midtrans',
      });
      return reply.send({ success: false, status: 'failed', message: `Pembayaran Midtrans ${midtrans.txStatus}.` });
    }
    return reply.send({
      success: false,
      status: midtrans.txStatus || 'pending',
      message: midtrans.statusMessage || 'Pembayaran masih menunggu penyelesaian.',
    });
  });

  app.post(`${prefix}/transactions/:id/cancel`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = req.params as { id: string };
    const txs = await loadUserTransactions(userId);
    const tx = txs.find((t) => t.id === id);

    if (!tx) {
      return reply.status(404).send({ success: false, message: 'Transaksi tidak ditemukan.' });
    }
    if (tx.status === 'settlement') {
      return reply.status(400).send({ success: false, message: 'Transaksi yang sudah lunas tidak dapat dibatalkan.' });
    }

    await updateBillingTransactionStatus({ orderId: id, targetUserId: userId, status: 'canceled' });
    return reply.send({ success: true, id, status: 'canceled', message: 'Tagihan tertunda dibatalkan.' });
  });
}
