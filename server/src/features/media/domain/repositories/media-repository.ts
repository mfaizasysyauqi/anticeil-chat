import type {
  ActivePauseMaps,
  MediaRetentionInfo,
  MediaRetentionMeta,
  MediaRetentionSweepResult,
  RegisterMediaRetentionParams,
  RegisterMessageMediaAttachmentsParams,
} from '../entities/retention.types';

export interface MediaRetentionSweepOptions {
  now?: Date;
  deleteObject?: (s3Key: string) => Promise<void>;
  io?: unknown;
}

export interface ActivePauseMapsOptions {
  io?: unknown;
  skipBoostSync?: boolean;
}

export interface MediaRepository {
  isS3Configured: () => boolean;
  getMediaCachePath: (s3Key: string) => string | null;
  extractS3KeyFromMediaRef: (urlOrKey?: string | null) => string | null;
  deleteStoredMediaObject: (s3Key: string) => Promise<void>;
  ensureMediaRetentionTable: () => Promise<void>;
  getActivePauseMaps: (now?: Date, options?: ActivePauseMapsOptions) => Promise<ActivePauseMaps>;
  getMediaRetentionInfo: (s3Key: string) => Promise<MediaRetentionInfo | null>;
  registerMediaRetention: (params: RegisterMediaRetentionParams) => Promise<MediaRetentionMeta | null>;
  registerMessageMediaAttachments: (
    params: RegisterMessageMediaAttachmentsParams
  ) => Promise<unknown[]>;
  enrichMessagesWithRetention: (messages: unknown[]) => Promise<unknown[]>;
  runMediaRetentionSweep: (
    options?: MediaRetentionSweepOptions
  ) => Promise<MediaRetentionSweepResult>;
  syncMediaPauseStates: (filter?: { userId?: string; colonyId?: string }) => Promise<void>;
}
