import { kvGet } from '../../../../core/infrastructure/db';
import { emitSocket, getReadyDb } from './integrations.runtime';
import { formatWebhookRecord, syncWebhookKv } from './integrations.webhooks.shared';

export function buildEmbedAttachmentsAndText(body: any): { content: string; attachments: any[] } {
  const rawContent =
    typeof body.content === 'string'
      ? body.content.trim()
      : body.message
      ? String(body.message).trim()
      : '';
  const attachments = Array.isArray(body.attachments) ? [...body.attachments] : [];
  const embeds = Array.isArray(body.embeds) ? body.embeds : [];

  const embedTextLines: string[] = [];
  for (const emb of embeds) {
    if (!emb || typeof emb !== 'object') continue;
    attachments.push({
      type: 'embed',
      title: emb.title || undefined,
      description: emb.description || undefined,
      url: emb.url || undefined,
      color: emb.color || '#5865f2',
      fields: Array.isArray(emb.fields) ? emb.fields : undefined,
      footer: emb.footer || undefined,
    });
    if (emb.title) embedTextLines.push(`**${String(emb.title)}**`);
    if (emb.description) embedTextLines.push(String(emb.description));
    if (Array.isArray(emb.fields)) {
      for (const f of emb.fields) {
        if (f?.name || f?.value) {
          embedTextLines.push(`• **${String(f.name || '')}**: ${String(f.value || '')}`);
        }
      }
    }
  }

  const combined =
    rawContent && embedTextLines.length > 0
      ? `${rawContent}\n\n${embedTextLines.join('\n')}`
      : rawContent || embedTextLines.join('\n');

  return { content: combined, attachments };
}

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
