import type { CommunityAuditEntry } from '@/features/chat/domain/entities/chat-types';
import type { AuditActionDescriptor } from '@/features/colony-settings/domain/entities/audit-action-descriptor';

export type {
  AuditActionDescriptor,
  AuditCategory,
} from '@/features/colony-settings/domain/entities/audit-action-descriptor';

export interface EnrichedAuditLog {
  id: string;
  raw: CommunityAuditEntry;
  actorName: string;
  actorId?: string;
  actorAvatar?: string;
  descriptor: AuditActionDescriptor;
  verb: string;
  targetName: string;
  diffSuffix: string;
  timestamp: string;
  details: Record<string, any>;
}
