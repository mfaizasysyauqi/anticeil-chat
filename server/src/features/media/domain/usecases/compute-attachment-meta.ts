export function computeAttachmentMeta(
  row: {
    remaining_ttl_seconds: number | string;
    is_paused: boolean;
    last_ticked_at: string | Date;
    created_at?: string | Date;
    expired_at?: string | Date | null;
    deleted_at?: string | Date | null;
  },
  livePaused?: boolean
) {
  const paused = livePaused !== undefined ? livePaused : Boolean(row.is_paused);
  const expired = Boolean(row.deleted_at || Number(row.remaining_ttl_seconds) <= 0);
  const remainingSec = Math.max(0, Number(row.remaining_ttl_seconds || 0));
  const lastMs = new Date(row.last_ticked_at || Date.now()).getTime();
  const expiresAt =
    paused || expired
      ? null
      : new Date(lastMs + remainingSec * 1000).toISOString();
  const expiredIso = row.expired_at
    ? new Date(row.expired_at).toISOString()
    : row.deleted_at
    ? new Date(row.deleted_at).toISOString()
    : null;

  return {
    retentionPaused: paused,
    expiresAt,
    expired,
    ...(expiredIso ? { expiredAt: expiredIso } : {}),
    uploadedAt: row.created_at ? new Date(row.created_at).toISOString() : undefined,
  };
}
