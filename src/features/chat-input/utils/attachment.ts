import { toast } from 'sonner';
import { translate } from '@/core/i18n';
import { uploadMediaToR2, type UploadRetentionOptions } from '@/lib/upload';
import { saveMediaToVault } from '@/lib/media-vault';
import {
  FREE_TIER_LIMIT,
  POLLEN_TIER_LIMIT,
  NECTAR_TIER_LIMIT,
  ROYAL_TIER_LIMIT,
  BOOST_LV3_LIMIT,
  getEffectivePlanId,
  getEffectiveUploadLimitBytes,
  type SubscriptionPlanId,
} from '@/features/billing/lib/plan-entitlements';

export { FREE_TIER_LIMIT, POLLEN_TIER_LIMIT, NECTAR_TIER_LIMIT, ROYAL_TIER_LIMIT, BOOST_LV3_LIMIT };

// Legacy export for backward compat
export const MAX_FILE_SIZE_BYTES = FREE_TIER_LIMIT;

export function getCurrentUserPlan(): SubscriptionPlanId {
  return getEffectivePlanId();
}

export function getUploadLimitForPlan(plan: SubscriptionPlanId | string, colonyBoostTier = 0): number {
  return getEffectiveUploadLimitBytes(plan, colonyBoostTier);
}

// ─── Client-side upload rate limiter (sliding window) ───
const RATE_LIMIT_WINDOW_MS = 60_000; // 60 seconds
const RATE_LIMIT_MAX = 5;            // max 5 uploads per window
const uploadTimestamps: number[] = [];

function isRateLimited(): boolean {
  const now = Date.now();
  // Purge expired entries
  while (uploadTimestamps.length > 0 && now - uploadTimestamps[0] > RATE_LIMIT_WINDOW_MS) {
    uploadTimestamps.shift();
  }
  return uploadTimestamps.length >= RATE_LIMIT_MAX;
}

function recordUpload(): void {
  uploadTimestamps.push(Date.now());
}

// ─── File type detection ───
type FileCategory = 'image' | 'video' | 'audio' | 'file';

function categorizeFile(file: File): FileCategory {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  return 'file';
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

const ALLOWED_EXTENSIONS = new Set([
  // Images
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp', '.ico',
  // Documents
  '.pdf', '.doc', '.docx', '.txt', '.csv', '.json', '.xlsx', '.xls', '.pptx', '.ppt', '.md', '.rtf',
  // Audio
  '.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.wma',
  // Video
  '.mp4', '.webm', '.mov', '.avi', '.mkv',
  // Archives
  '.zip', '.rar', '.7z', '.tar', '.gz',
]);

function isAllowedFile(file: File): boolean {
  // Check MIME type categories
  if (file.type.startsWith('image/') || file.type.startsWith('video/') || file.type.startsWith('audio/')) return true;
  // Check by extension
  const ext = '.' + file.name.split('.').pop()?.toLowerCase();
  return ALLOWED_EXTENSIONS.has(ext);
}

// ─── Exported types & function ───

export interface ProcessedAttachment {
  type: FileCategory;
  url: string;
  name: string;
  size: string;
  s3Key?: string;
  uploadedAt?: string;
  retentionPaused?: boolean;
  expiresAt?: string | null;
  isSpoiler?: boolean;
}

export interface ProcessFileOptions {
  onUpgradeClick?: () => void;
  userPlan?: SubscriptionPlanId;
  colonyBoostTier?: number;
  retention?: UploadRetentionOptions;
}

export const MAX_UPLOAD_FILES_LIMIT = 10;

export async function processFileObject(
  file: File,
  options?: ProcessFileOptions,
): Promise<ProcessedAttachment | null> {
  // 1. Allowed file type check
  if (!isAllowedFile(file)) {
    toast.error(translate('Format file "{{name}}" tidak didukung. Unggah gambar, dokumen, audio, atau video.', { name: file.name }));
    return null;
  }

  // 2. Dynamic Tier-based file size check (personal plan + colony boost tier)
  const category = categorizeFile(file);
  const currentPlan = options?.userPlan || getCurrentUserPlan();
  const colonyBoostTier = options?.colonyBoostTier ?? 0;
  const maxLimit = getUploadLimitForPlan(currentPlan, colonyBoostTier);

  if (file.size > maxLimit) {
    if (maxLimit < POLLEN_TIER_LIMIT && file.size <= NECTAR_TIER_LIMIT) {
      const suggestedTier = file.size <= POLLEN_TIER_LIMIT ? 'Pollen (50MB)' : 'Nectar VIP (1GB)';
      toast.error(
        translate(
          'File "{{name}}" ({{size}}) melebihi batas {{limit}}. Tingkatkan ke {{tier}} untuk batas upload lebih besar!',
          { name: file.name, size: formatSize(file.size), limit: formatSize(maxLimit), tier: suggestedTier }
        ),
        {
          duration: 6000,
          action: options?.onUpgradeClick
            ? {
                label: translate('Upgrade'),
                onClick: options.onUpgradeClick,
              }
            : undefined,
        },
      );
    } else if (currentPlan === 'nectar_basic' && file.size <= NECTAR_TIER_LIMIT) {
      toast.error(
        translate(
          'File "{{name}}" ({{size}}) melebihi batas {{limit}}. Tingkatkan ke Nectar VIP untuk upload hingga 1GB!',
          { name: file.name, size: formatSize(file.size), limit: formatSize(maxLimit) }
        ),
        {
          duration: 6000,
          action: options?.onUpgradeClick
            ? {
                label: translate('Upgrade Nectar'),
                onClick: options.onUpgradeClick,
              }
            : undefined,
        },
      );
    } else {
      toast.error(
        translate('Ukuran file "{{name}}" maksimal {{limit}}. File berukuran {{size}}.', {
          name: file.name,
          limit: formatSize(maxLimit),
          size: formatSize(file.size),
        })
      );
    }
    return null;
  }

  recordUpload();

  const remote = await uploadMediaToR2(file, file.name, options?.retention);
  if (remote.isRemote && (remote.s3Key || remote.url)) {
    void saveMediaToVault({ s3Key: remote.s3Key, url: remote.url }, file, file.type);
  }

  return {
    type: category,
    url: remote.url,
    name: file.name,
    size: formatSize(file.size),
    ...(remote.s3Key ? { s3Key: remote.s3Key } : {}),
    ...(remote.uploadedAt ? { uploadedAt: remote.uploadedAt } : {}),
    ...(remote.retentionPaused !== undefined ? { retentionPaused: remote.retentionPaused } : {}),
    ...(remote.expiresAt !== undefined ? { expiresAt: remote.expiresAt } : {}),
  };
}

export async function processFilesBatch(
  files: FileList | File[],
  currentCount: number,
  onAddAttachment: (attachment: ProcessedAttachment) => void,
  onLimitExceeded: () => void,
  options?: ProcessFileOptions,
) {
  const fileArray = Array.from(files);
  if (fileArray.length === 0) return;

  if (currentCount >= MAX_UPLOAD_FILES_LIMIT || currentCount + fileArray.length > MAX_UPLOAD_FILES_LIMIT) {
    onLimitExceeded();
  }

  const allowedToAdd = fileArray.slice(0, Math.max(0, MAX_UPLOAD_FILES_LIMIT - currentCount));
  for (const file of allowedToAdd) {
    const att = await processFileObject(file, options);
    if (att) {
      onAddAttachment(att);
    }
  }
}

export function processFileInput(
  e: React.ChangeEvent<HTMLInputElement>,
  onSuccess: (attachment: ProcessedAttachment) => void,
  options?: ProcessFileOptions,
) {
  const files = e.target.files;
  if (!files || files.length === 0) return;
  e.target.value = '';

  for (let i = 0; i < files.length; i++) {
    processFileObject(files[i], options).then((att) => {
      if (att) onSuccess(att);
    });
  }
}
