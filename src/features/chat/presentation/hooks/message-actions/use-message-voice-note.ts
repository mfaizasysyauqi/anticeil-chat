import { uploadMediaToR2 } from '@/shared/utils/upload';
import type { UseMessageActionsOptions } from '@/features/chat/presentation/hooks/message-actions/types';

export function useMessageVoiceNote({
  options,
  handleSendMessage,
}: {
  options: UseMessageActionsOptions;
  handleSendMessage: (customContent?: string, customAttachment?: any) => Promise<void>;
}) {
  const {
    currentUser,
    activeChannel,
    activeColony,
    setAuthFeatureInfo,
    setIsAuthRequiredOpen,
    t,
  } = options;

  // Voice Note Send
  const handleSendVoiceNote = async (blob: Blob, durationSeconds: number) => {
    if (!currentUser) {
      setAuthFeatureInfo({
        title: t('Kirim Pesan Suara'),
        desc: t('Masuk ke Anticeil untuk mengirim voice note.'),
      });
      setIsAuthRequiredOpen(true);
      return;
    }
    const isDmChannel = Boolean(
      activeChannel?.category === 'DIRECT MESSAGES' ||
        activeChannel?.id?.startsWith('dm-') ||
        activeChannel?.id?.startsWith('gdm-'),
    );
    const retention = {
      scope: (isDmChannel || !activeColony?.id || activeColony.id === 'anticeil'
        ? 'personal'
        : 'colony') as 'personal' | 'colony',
      colonyId: activeColony?.id,
      channelId: activeChannel?.id,
    };
    const ext = blob.type?.includes('ogg') ? 'ogg' : blob.type?.includes('mp4') ? 'm4a' : 'webm';
    const remote = await uploadMediaToR2(blob, `voice_note_${Date.now()}.${ext}`, retention);
    if (!remote.url) return;

    const voiceAttachment = {
      name: `Voice Note (${Math.round(durationSeconds)}s)`,
      type: 'voice-note' as const,
      url: remote.url,
      ...(remote.s3Key ? { s3Key: remote.s3Key } : {}),
      ...(remote.uploadedAt ? { uploadedAt: remote.uploadedAt } : {}),
      ...(remote.retentionPaused !== undefined ? { retentionPaused: remote.retentionPaused } : {}),
      ...(remote.expiresAt !== undefined ? { expiresAt: remote.expiresAt } : {}),
      duration: durationSeconds,
      size: `${Math.max(1, Math.round(blob.size / 1024))} KB`,
    };
    await handleSendMessage('', voiceAttachment);
  };

  return handleSendVoiceNote;
}
