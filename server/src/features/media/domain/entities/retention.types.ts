export type MediaScope = 'personal' | 'colony';

export interface MediaRetentionMeta {
  retentionPaused: boolean;
  expiresAt: string | null;
  expired: boolean;
  expiredAt?: string;
  uploadedAt?: string;
}

export interface MediaRetentionInfo {
  s3Key: string;
  deletedAt: string | null;
  expiredAt: string | null;
  retentionPaused: boolean;
  expiresAt: string | null;
}

export interface ActivePauseMaps {
  activePersonalUsers: Map<string, Date | null>;
  boostedColonies: Set<string>;
}

export interface MediaRetentionSweepResult {
  checked: number;
  paused: number;
  ticked: number;
  purged: number;
}

export interface RegisterMediaRetentionParams {
  s3Key: string;
  scope: MediaScope;
  ownerId?: string | null;
  colonyId?: string | null;
  channelId?: string | null;
  messageId?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
}

export interface RegisterMessageMediaAttachmentsParams {
  channelId: string;
  hubId?: string | null;
  messageId: string;
  senderId?: string | null;
  attachments?: unknown[];
}
