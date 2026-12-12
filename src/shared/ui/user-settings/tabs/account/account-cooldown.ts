export function formatCooldownLabel(endIso?: string | null): string {
  if (!endIso) return '';
  const endMs = new Date(endIso).getTime();
  const diff = endMs - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return '';
  const totalHours = Math.ceil(diff / (60 * 60 * 1000));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const dateStr = new Date(endMs).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const remStr = days > 0 ? (hours > 0 ? `${days} hari ${hours} jam` : `${days} hari`) : `${hours} jam`;
  return `${remStr} (hingga ${dateStr})`;
}
