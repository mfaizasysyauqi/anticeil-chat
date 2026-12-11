import type { FastifyInstance } from 'fastify';
import { dbQuery, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { ensureBillingTables } from '../../data/repositories/order.service';
import { loadUserPaymentMethods } from '../../data/repositories/billing.state.service';
import { maskAccountDetails } from '../../data/repositories/billing.gateway';
import type { PaymentMethodRow } from '../../domain/entities/billing.types';

export function registerPaymentMethodRoutes(app: FastifyInstance, prefix: string): void {
  app.get(`${prefix}/payment-methods`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    return loadUserPaymentMethods(userId);
  });

  app.post(`${prefix}/payment-methods`, async (req, reply) => {
    await ensureBillingTables();
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = ((req as any).body || {}) as Record<string, any>;
    const type = (['e-wallet', 'bank_transfer', 'card'].includes(body.type) ? body.type : 'e-wallet') as
      | 'e-wallet'
      | 'bank_transfer'
      | 'card';
    const provider = String(body.provider || '').trim();
    const rawAccount = String(body.accountNumber || body.details || '').trim();
    const customName = String(body.name || '').trim();

    if (!provider && !customName) {
      return reply.status(400).send({ success: false, message: 'Nama atau penyedia metode pembayaran wajib diisi.' });
    }
    if (!rawAccount) {
      return reply.status(400).send({ success: false, message: 'Nomor akun, VA, e-wallet, atau 4 digit terakhir kartu wajib diisi.' });
    }

    const { details, last4 } = maskAccountDetails(type, provider, rawAccount);
    const name = customName || (provider ? `${provider}` : 'Metode Pembayaran');
    const existing = await loadUserPaymentMethods(userId);
    const isDefault = body.isDefault === true || existing.length === 0;
    const newMethod: PaymentMethodRow = {
      id: `pm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      type,
      provider: provider || null,
      details,
      last4,
      isDefault,
      createdAt: new Date().toISOString(),
    };

    try {
      if (isDefault) {
        await dbQuery('UPDATE anticeil_payment_methods SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1', [
          userId,
        ]);
      }
      await dbQuery(
        `INSERT INTO anticeil_payment_methods (id, user_id, name, type, provider, details, last4, is_default)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [newMethod.id, userId, newMethod.name, newMethod.type, newMethod.provider, newMethod.details, newMethod.last4, isDefault]
      );
    } catch {
      const key = `billing_payment_methods_${userId}`;
      const updated = existing.map((p) => (isDefault ? { ...p, isDefault: false } : p));
      await kvSet(key, [newMethod, ...updated]);
    }

    return reply.status(201).send(newMethod);
  });

  app.patch(`${prefix}/payment-methods/:id`, async (req, reply) => {
    await ensureBillingTables();
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = req.params as { id: string };
    const body = ((req as any).body || {}) as Record<string, any>;
    const existing = await loadUserPaymentMethods(userId);
    const target = existing.find((p) => p.id === id);

    if (!target) {
      return reply.status(404).send({ success: false, message: 'Metode pembayaran tidak ditemukan.' });
    }

    const nextName = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : target.name;
    const nextDetails = typeof body.details === 'string' && body.details.trim() ? body.details.trim() : target.details;
    const nextDefault = body.isDefault === true ? true : body.isDefault === false ? false : target.isDefault;

    try {
      if (nextDefault) {
        await dbQuery('UPDATE anticeil_payment_methods SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1', [
          userId,
        ]);
      }
      await dbQuery(
        `UPDATE anticeil_payment_methods
         SET name = $3, details = $4, is_default = $5, updated_at = NOW()
         WHERE id = $1 AND user_id = $2`,
        [id, userId, nextName, nextDetails, nextDefault]
      );
    } catch {
      const key = `billing_payment_methods_${userId}`;
      const updatedList = existing.map((p) => {
        if (p.id === id) return { ...p, name: nextName, details: nextDetails, isDefault: nextDefault };
        return nextDefault ? { ...p, isDefault: false } : p;
      });
      await kvSet(key, updatedList);
    }

    const refreshed = await loadUserPaymentMethods(userId);
    return refreshed.find((p) => p.id === id) || { ...target, name: nextName, details: nextDetails, isDefault: nextDefault };
  });

  app.delete(`${prefix}/payment-methods/:id`, async (req, reply) => {
    await ensureBillingTables();
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = req.params as { id: string };
    const existing = await loadUserPaymentMethods(userId);
    const target = existing.find((p) => p.id === id);

    if (!target) {
      return reply.status(404).send({ success: false, message: 'Metode pembayaran tidak ditemukan.' });
    }

    const remaining = existing.filter((p) => p.id !== id);
    const promoteId = target.isDefault && remaining.length > 0 ? remaining[0].id : null;

    try {
      await dbQuery('DELETE FROM anticeil_payment_methods WHERE id = $1 AND user_id = $2', [id, userId]);
      if (promoteId) {
        await dbQuery('UPDATE anticeil_payment_methods SET is_default = TRUE, updated_at = NOW() WHERE id = $1 AND user_id = $2', [
          promoteId,
          userId,
        ]);
      }
    } catch {
      const key = `billing_payment_methods_${userId}`;
      await kvSet(
        key,
        remaining.map((p) => (p.id === promoteId ? { ...p, isDefault: true } : p))
      );
    }

    return { success: true, id };
  });
}
