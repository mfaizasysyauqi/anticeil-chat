import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import { getDbUserProfile, getReqUserId, kvGet, kvSet } from '../../../../core/infrastructure/db';
import {
  creditPaidDew,
  creditShopItemPurchase,
  resolveShopItemById,
  spendPaidDew,
} from '../../../billing/data/repositories/order.service';
import { registerDual, withGiftBalanceLock } from '../../data/repositories/community-extras.shared';
import { dispatchUserNotifications } from '../../data/repositories/notifications-audit.service';

export function registerGiftBillingRoutes(app: FastifyInstance) {
  for (const giftPath of ['/v1/community/shop/gift', '/v1/colony/shop/gift']) {
    registerDual(app, 'post', giftPath, async (req, reply) => {
      const senderId = getReqUserId(req);
      if (!senderId || senderId === 'default-user') {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan untuk mengirim hadiah.' });
      }
      const { itemId, recipientId, note = '' } = (req.body as any) || {};
      if (!itemId || !recipientId) {
        return reply.status(400).send({ message: 'Item dan penerima hadiah wajib diisi.' });
      }
      if (String(recipientId) === senderId) {
        return reply.status(400).send({ message: 'Tidak dapat mengirim hadiah ke diri sendiri.' });
      }

      const item = await resolveShopItemById(itemId);
      if (!item) {
        return reply.status(404).send({ message: 'Item toko tidak ditemukan.' });
      }

      const costDew = Number(item.priceDew ?? item.priceOrbs ?? 0);
      if (!Number.isFinite(costDew) || costDew <= 0 || item.allowDew === false) {
        return reply.status(400).send({
          error: 'DEW_GIFT_UNAVAILABLE',
          message: 'Item ini hanya tersedia untuk pembelian IDR atau tidak dapat dihadiahkan dengan Dew.',
        });
      }
      return withGiftBalanceLock(senderId, async () => {
        const spend = await spendPaidDew(senderId, costDew);
        if (!spend.ok) {
          return reply.status(400).send({
            error: 'INSUFFICIENT_DEW',
            message: spend.seasonalDewOnly
              ? `Kirim hadiah Toko memakai Dew Permanen (${spend.balance.paidDew} DEW, dibutuhkan ${costDew} DEW). Dew Musiman hanya untuk belanja pribadi.`
              : `Saldo Dew Permanen tidak cukup (${spend.balance.paidDew} DEW, dibutuhkan ${costDew} DEW).`,
          });
        }

        const orderId = `GFT-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        const creditResult = await creditShopItemPurchase({
          targetUserId: String(recipientId),
          itemId,
          orderId,
          gateway: 'dew_gift',
        });
        if (creditResult.alreadyOwned) {
          await creditPaidDew(senderId, costDew);
          return reply.status(409).send({ message: 'Penerima sudah memiliki item ini di inventarisnya.' });
        }

        const senderProf = await getDbUserProfile(senderId).catch(() => null);
        const senderKv = await kvGet<any>(`user_profile_kv_${senderId}`, null);
        const senderName = senderProf?.name || senderKv?.displayName || 'Teman Anticeil';

        const giftRecord = {
          id: orderId,
          type: 'shop_item',
          itemId: item.id,
          title: item.name,
          senderUserId: senderId,
          senderName,
          recipientUserId: String(recipientId),
          note: String(note || '').slice(0, 200),
          createdAt: new Date().toISOString(),
        };
        const gKey = `billing_gifts_${recipientId}`;
        const existingGifts = await kvGet<any[]>(gKey, []);
        await kvSet(gKey, [giftRecord, ...(Array.isArray(existingGifts) ? existingGifts : [])].slice(0, 50));

        await dispatchUserNotifications({
          ds: null,
          dbReady: false,
          app,
          recipientIds: [String(recipientId)],
          actorId: senderId,
          actorName: senderName,
          actorAvatar: (senderProf as any)?.avatar || senderKv?.avatarUrl || null,
          type: 'activity',
          title: `Hadiah Toko dari ${senderName}`,
          summary: `${senderName} mengirimkan hadiah "${item.name}"${note ? ` dengan catatan: "${note}"` : '!'}`,
        }).catch(() => {});

        return {
          success: true,
          gift: giftRecord,
          item: creditResult.item || item,
          remainingDew: spend.balance.paidDew,
          newBalance: spend.balance,
        };
      });
    });
  }

  registerDual(app, 'post', '/v1/billing/enterprise-inquiry', async (req, reply) => {
    const userId = getReqUserId(req);
    const body = (req.body as any) || {};
    const companyName = String(body.companyName || '').trim();
    const contactEmail = String(body.email || '').trim();
    if (!companyName || !contactEmail) {
      return reply.status(400).send({ message: 'Nama organisasi dan email kontak wajib diisi.' });
    }
    const inquiry = {
      id: `ent_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      userId,
      companyName,
      email: contactEmail,
      seats: Math.max(1, Number(body.seats || 25)),
      notes: String(body.notes || '').slice(0, 1000),
      status: 'submitted',
      createdAt: new Date().toISOString(),
    };
    const allInquiries = await kvGet<any[]>('billing_enterprise_inquiries', []);
    await kvSet('billing_enterprise_inquiries', [inquiry, ...(Array.isArray(allInquiries) ? allInquiries : [])].slice(0, 200));
    return { success: true, inquiryId: inquiry.id, inquiry };
  });
}
