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
