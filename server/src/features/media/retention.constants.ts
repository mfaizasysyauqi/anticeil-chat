import type { FastifyInstance } from 'fastify';
import { dbQuery } from '../../infrastructure/db';
import { syncExpiredColonyBoosts } from '../community/boost-reset.service';
import {
  deleteStoredMediaObject,
  extractS3KeyFromMediaRef,
} from './upload.routes';


export const MEDIA_RETENTION_SECONDS = 90 * 24 * 60 * 60; // 7,776,000s

export const PERSONAL_PAID_PLANS = new Set([
  'nectar_basic',
  'pollen',
  'nectar_boost',
  'nectar',
  'nectar_1y',
  'royal_enterprise',
  'royal',
]);

export const CHAT_MEDIA_TYPES = new Set(['image', 'video', 'audio', 'voice-note', 'file']);
