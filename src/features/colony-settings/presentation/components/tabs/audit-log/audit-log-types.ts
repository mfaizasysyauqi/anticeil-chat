import type { CommunityAuditEntry } from '@/features/chat/domain/entities/chat-types';

export type AuditCategory =
  | 'server'
  | 'roles'
  | 'channels'
  | 'moderation'
  | 'expressions'
  | 'invites'
  | 'webhooks'
  | 'apps';

export interface AuditActionDescriptor {
  verb: string;
  category: AuditCategory;
  kind:
    | 'role_create'
    | 'role_update'
    | 'role_delete'
    | 'server_update'
    | 'server_boost'
    | 'channel_create'
    | 'channel_update'
    | 'channel_delete'
    | 'message_pin'
    | 'member_ban'
    | 'member_unban'
    | 'member_kick'
    | 'member_role'
    | 'member_join'
    | 'automod_block'
    | 'invite_create'
    | 'invite_revoke'
    | 'sound_create'
    | 'sound_delete'
    | 'emoji_create'
    | 'emoji_delete'
    | 'sticker_create'
    | 'sticker_delete'
    | 'webhook_event'
    | 'app_event'
    | 'integration_event';
}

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
