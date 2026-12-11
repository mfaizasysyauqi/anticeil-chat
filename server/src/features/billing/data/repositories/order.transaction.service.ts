import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureBillingTables } from './order.tables.service';

export async function recordBillingTransaction(tx: {
  id: string;
  userId: string;
  planId: string;
  description: string;
  amount: number;
  currency?: string;
  status?: string;
  paymentType?: string | null;
  gateway?: string | null;
  snapToken?: string | null;
  paymentUrl?: string | null;
}): Promise<void> {
  await ensureBillingTables();
  const nowIso = new Date().toISOString();
  try {
    await dbQuery(
      `INSERT INTO anticeil_billing_transactions
        (id, user_id, plan_id, description, amount, currency, status, snap_token, payment_type, payment_url, gateway)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (id) DO UPDATE SET
         snap_token = COALESCE($8, anticeil_billing_transactions.snap_token),
         payment_type = COALESCE($9, anticeil_billing_transactions.payment_type),
         payment_url = COALESCE($10, anticeil_billing_transactions.payment_url),
         gateway = COALESCE($11, anticeil_billing_transactions.gateway),
         updated_at = NOW()`,
      [
        tx.id,
        tx.userId,
        tx.planId,
        tx.description,
        Math.round(Number(tx.amount) || 0),
        tx.currency || 'IDR',
        tx.status || 'pending',
        tx.snapToken || null,
        tx.paymentType || null,
        tx.paymentUrl || null,
        tx.gateway || null,
      ]
    );
    return;
  } catch {}

  const kvKey = `billing_transactions_${tx.userId}`;
  const list = await kvGet<any[]>(kvKey, []);
  const clean = Array.isArray(list) ? list.filter((item) => item?.id !== tx.id) : [];
  await kvSet(kvKey, [
    {
      id: tx.id,
      userId: tx.userId,
      planId: tx.planId,
      description: tx.description,
      amount: Math.round(Number(tx.amount) || 0),
      currency: tx.currency || 'IDR',
      status: tx.status || 'pending',
      paymentType: tx.paymentType || null,
      gateway: tx.gateway || null,
      snapToken: tx.snapToken || null,
      paymentUrl: tx.paymentUrl || null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ...clean,
  ]);
}

export async function updateBillingTransactionStatus(opts: {
  orderId: string;
  targetUserId?: string;
  status: string;
  paymentType?: string;
  gateway?: string;
}): Promise<void> {
  await ensureBillingTables();
  const nowIso = new Date().toISOString();
  try {
    await dbQuery(
      `UPDATE anticeil_billing_transactions
       SET status = $2,
           payment_type = COALESCE($3, payment_type),
           gateway = COALESCE($4, gateway),
           updated_at = NOW()
       WHERE id = $1`,
      [opts.orderId, opts.status, opts.paymentType || null, opts.gateway || null]
    );
  } catch {}

  if (opts.targetUserId) {
    const kvKey = `billing_transactions_${opts.targetUserId}`;
    const list = await kvGet<any[]>(kvKey, []);
    if (Array.isArray(list) && list.some((item) => item?.id === opts.orderId)) {
      await kvSet(
        kvKey,
        list.map((item) =>
          item?.id === opts.orderId
            ? {
                ...item,
                status: opts.status,
                paymentType: opts.paymentType || item.paymentType,
                gateway: opts.gateway || item.gateway,
                updatedAt: nowIso,
              }
            : item
        )
      );
    }
  }
}
