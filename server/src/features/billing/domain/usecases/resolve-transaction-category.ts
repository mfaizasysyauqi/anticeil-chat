export function resolveTxCategory(planId?: string | null, description?: string | null, id?: string | null): string {
  const p = String(planId || '').toLowerCase();
  const d = String(description || '').toLowerCase();
  const oid = String(id || '').toUpperCase();
  if (oid.includes('-BST-') || p === 'colony_boost' || d.includes('boost')) return 'boost';
  if (oid.includes('-GFT-') || p.startsWith('gift_') || d.includes('hadiah') || d.includes('gift')) return 'gift';
  if (oid.includes('-SHP-') || p.startsWith('shop_')) return 'shop';
  return 'subscription';
}
