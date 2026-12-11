import { loadStoredAuditLog, saveStoredAuditLog } from '@/features/chat/data/chat-defaults';
import type { ColonyAuditEntry } from '@/features/chat/domain/entities/chat-types';

export function recordAudit(
  colonyId: string,
  action: string,
  actorName: string,
  targetName: string = '',
  details?: ColonyAuditEntry['details'],
): void {
  const entry: ColonyAuditEntry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    colonyId,
    action,
    actorName: actorName || 'Admin',
    targetName,
    details,
    createdAt: new Date().toISOString(),
  };
  const stored = loadStoredAuditLog(colonyId);
  const updated = [entry, ...stored].slice(0, 100);
  saveStoredAuditLog(colonyId, updated);
}
