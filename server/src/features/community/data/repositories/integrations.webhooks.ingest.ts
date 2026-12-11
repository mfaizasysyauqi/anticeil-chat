import { kvGet } from '../../../../core/infrastructure/db';
import { buildEmbedAttachmentsAndText } from '../../domain/usecases/build-embed-attachments-and-text';
import { emitSocket, getReadyDb } from './integrations.runtime';
import { formatWebhookRecord, syncWebhookKv } from './integrations.webhooks.shared';

export { buildEmbedAttachmentsAndText };

export async function preparePublicWebhookIngest(params: {
  webhookId: string;
  token: string;
  body: any;
}) {
  const ds = await getReadyDb();
  let webhook: any = null;

  if (ds) {
    try {
      const rows = await ds.query('SELECT * FROM anticeil_colony_webhooks WHERE id = $1 LIMIT 1', [
        params.webhookId,
      ]);
      if (rows?.[0]) webhook = formatWebhookRecord(rows[0]);
    } catch {}
  }

  if (!webhook) {
    const kvHook = await kvGet<any>(`colony_webhook_by_id_${params.webhookId}`, null);
    if (kvHook) webhook = formatWebhookRecord(kvHook);
  }

  if (!webhook || webhook.token !== params.token) {
    return { ok: false as const, status: 404, error: 'Webhook tidak ditemukan atau token tidak valid.' };
  }
  if (webhook.enabled === false) {
    return {
      ok: false as const,
      status: 403,
      error: 'WEBHOOK_DISABLED',
      message: 'Webhook ini sedang dijeda. Aktifkan kembali di pengaturan Integrasi untuk menerima payload.',
    };
  }

  const { content, attachments } = buildEmbedAttachmentsAndText(params.body || {});
  if (!content && attachments.length === 0) {
    return { ok: false as const, status: 400, error: 'content, embeds, or attachments required' };
  }

  const nowIso = new Date().toISOString();
  const nextCount = Number(webhook.deliveryCount || 0) + 1;

  if (ds) {
    try {
      await ds.query(
        'UPDATE anticeil_colony_webhooks SET delivery_count = COALESCE(delivery_count, 0) + 1, last_used_at = NOW(), updated_at = NOW() WHERE id = $1',
        [webhook.id]
      );
    } catch {}
  }

  const updated = formatWebhookRecord({
    ...webhook,
    deliveryCount: nextCount,
    lastUsedAt: nowIso,
    updatedAt: nowIso,
  });
  await syncWebhookKv(updated);
  emitSocket('COLONY_WEBHOOK_UPDATED', { colonyId: updated.colonyId, action: 'delivered', webhook: updated });

  const botName = String(
    params.body?.username || params.body?.botName || updated.name || 'Webhook Bot'
  ).trim();
  const botAvatar = params.body?.avatar_url || params.body?.botAvatar || updated.avatarUrl || null;

  return {
    ok: true as const,
    webhook: updated,
    forwardBody: {
      ...(params.body || {}),
      channelId: updated.channelId,
      hubId: updated.colonyId,
      botName,
      botAvatar,
      content,
      attachments,
    },
  };
}
