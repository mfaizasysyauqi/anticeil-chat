import { dbQuery, kvGet } from '../../../../core/infrastructure/db';
import { SETTLED_STATUSES } from './family.shared';
import { FamilySharedReport } from '../../domain/entities/family.types';

export async function loadPurchases(targetMemberId: string, sinceIso: string) {
  const purchases: any[] = [];
  try {
    const txRows = await dbQuery<any>(
      `SELECT id, plan_id, description, amount, currency, status, payment_type, created_at
       FROM anticeil_billing_transactions
       WHERE user_id = $1
         AND LOWER(status) = ANY($2::text[])
         AND created_at >= $3::timestamptz
       ORDER BY created_at DESC
       LIMIT 50`,
      [targetMemberId, SETTLED_STATUSES, sinceIso],
    );
    for (const tx of txRows) {
      purchases.push({
        id: tx.id,
        title: tx.description,
        planId: tx.plan_id,
        amount: Number(tx.amount || 0),
        currency: tx.currency || 'IDR',
        isSubscription:
          !String(tx.plan_id || '').toLowerCase().startsWith('shop_') &&
          !String(tx.id || '').includes('-SHP-') &&
          !String(tx.id || '').includes('-GFT-') &&
          String(tx.plan_id || '').toLowerCase() !== 'colony_boost',
        purchasedAt: tx.created_at ? new Date(tx.created_at).toISOString() : sinceIso,
      });
    }
  } catch {}

  try {
    const txKv = await kvGet<any[]>(`billing_transactions_${targetMemberId}`, []);
    for (const tx of Array.isArray(txKv) ? txKv : []) {
      const pAt = tx?.createdAt ? new Date(tx.createdAt).toISOString() : null;
      const status = String(tx?.status || '').toLowerCase();
      if (pAt && pAt >= sinceIso && SETTLED_STATUSES.includes(status) && !purchases.some((p) => p.id === tx.id)) {
        purchases.push({
          id: tx.id,
          title: tx.description || tx.planId,
          planId: tx.planId,
          amount: Number(tx.amount || 0),
          currency: tx.currency || 'IDR',
          isSubscription:
            !String(tx.planId || '').toLowerCase().startsWith('shop_') &&
            !String(tx.id || '').includes('-SHP-') &&
            !String(tx.id || '').includes('-GFT-') &&
            String(tx.planId || '').toLowerCase() !== 'colony_boost',
          purchasedAt: pAt,
        });
      }
    }
  } catch {}

  try {
    const shopInv = await kvGet<any[]>(`community_shop_inventory_${targetMemberId}`, []);
    for (const item of Array.isArray(shopInv) ? shopInv : []) {
      const pAt = item?.purchasedAt ? new Date(item.purchasedAt).toISOString() : null;
      if (pAt && pAt >= sinceIso && !purchases.some((p) => p.id === item.transactionId)) {
        const isDew = Boolean(item.priceDew || item.priceOrbs) && !item.priceIdr;
        purchases.push({
          id: item.transactionId || item.id,
          title: item.name || item.id,
          planId: `shop_${item.id}`,
          amount: isDew ? Number(item.priceDew || item.priceOrbs || 0) : Number(item.priceIdr || 0),
          currency: isDew ? 'DEW' : 'IDR',
          isSubscription: false,
          purchasedAt: pAt,
        });
      }
    }
  } catch {}
  purchases.sort((a, b) => (b.purchasedAt > a.purchasedAt ? 1 : -1));
  return purchases;
}

export async function loadGiftsReceived(targetMemberId: string, sinceIso: string) {
  let giftsReceived: any[] = [];
  try {
    const giftRows = await dbQuery<any>(
      `SELECT g.id, g.type, g.title, g.sender_user_id, g.redeemed_at, g.created_at,
              ui."firstName", ui."lastName", u.username
       FROM anticeil_gifts g
       LEFT JOIN "user" u ON u.id = g.sender_user_id
       LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
       WHERE g.recipient_user_id = $1
         AND COALESCE(g.redeemed_at, g.created_at) >= $2::timestamptz
       ORDER BY COALESCE(g.redeemed_at, g.created_at) DESC
       LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    giftsReceived = giftRows.map((g) => ({
      id: g.id,
      title: g.title,
      type: g.type,
      senderName:
        [g.firstName, g.lastName].filter(Boolean).join(' ').trim() ||
        (g.username ? `@${g.username}` : 'Teman Anticeil'),
      receivedAt: (g.redeemed_at || g.created_at)
        ? new Date(g.redeemed_at || g.created_at).toISOString()
        : sinceIso,
    }));
  } catch {
    const kvGifts = await kvGet<any[]>(`billing_gifts_${targetMemberId}`, []);
    giftsReceived = (Array.isArray(kvGifts) ? kvGifts : [])
      .filter((g) => !g.createdAt || g.createdAt >= sinceIso)
      .slice(0, 30)
      .map((g) => ({
        id: g.id,
        title: g.title || g.name || 'Hadiah Anticeil',
        type: g.type || 'shop',
        senderName: g.senderName || 'Teman Anticeil',
        receivedAt: g.receivedAt || g.createdAt || sinceIso,
      }));
  }
  return giftsReceived;
}

export async function loadSharedReports(targetMemberId: string, sinceIso: string) {
  let sharedReports: FamilySharedReport[] = [];
  try {
    const repRows = await dbQuery<any>(
      `SELECT * FROM anticeil_family_shared_reports
       WHERE reporter_teen_id = $1 AND share_with_guardian = TRUE AND created_at >= $2::timestamptz
       ORDER BY created_at DESC LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    sharedReports = repRows.map((r) => ({
      id: r.id,
      reporterTeenId: r.reporter_teen_id,
      category: r.category,
      targetSummary: r.target_summary,
      reason: r.reason,
      shareWithGuardian: Boolean(r.share_with_guardian),
      status: r.status || 'submitted',
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : sinceIso,
    }));
  } catch {
    const kvReps = await kvGet<FamilySharedReport[]>(`family_reports_kv_${targetMemberId}`, []);
    sharedReports = (Array.isArray(kvReps) ? kvReps : []).filter(
      (r) => r.shareWithGuardian && r.createdAt >= sinceIso,
    );
  }
  return sharedReports;
}
