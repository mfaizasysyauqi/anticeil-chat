import type { OverlayReportRecord } from '../entities/overlay.types';

export function mapReportRow(row: any): OverlayReportRecord {
  let diagnostics: Record<string, unknown> = {};
  if (row?.diagnostics && typeof row.diagnostics === 'object') {
    diagnostics = row.diagnostics;
  } else if (typeof row?.diagnostics === 'string') {
    try {
      diagnostics = JSON.parse(row.diagnostics);
    } catch {}
  }
  return {
    id: String(row.id),
    userId: String(row.user_id ?? row.userId ?? ''),
    category: String(row.category || 'general'),
    title: String(row.title || ''),
    description: String(row.description || ''),
    diagnostics,
    status: String(row.status || 'open'),
    createdAt: row.created_at
      ? new Date(row.created_at).toISOString()
      : String(row.createdAt || new Date().toISOString()),
  };
}
