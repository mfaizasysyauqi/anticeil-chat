import type { MediaRepository } from '../../domain/repositories/media-repository';
import {
  deleteStoredMediaObject,
  extractS3KeyFromMediaRef,
  getMediaCachePath,
  isS3Configured,
} from './media-storage';
import {
  enrichMessagesWithRetention,
  getMediaRetentionInfo,
  registerMediaRetention,
  registerMessageMediaAttachments,
  syncMediaPauseStates,
} from './retention.attachments';
import {
  ensureMediaRetentionTable,
  getActivePauseMaps,
  runMediaRetentionSweep,
} from './retention.runtime';

export const mediaRepository: MediaRepository = {
  isS3Configured,
  getMediaCachePath,
  extractS3KeyFromMediaRef,
  deleteStoredMediaObject,
  ensureMediaRetentionTable,
  getActivePauseMaps,
  getMediaRetentionInfo,
  registerMediaRetention,
  registerMessageMediaAttachments,
  enrichMessagesWithRetention,
  runMediaRetentionSweep,
  syncMediaPauseStates,
};
