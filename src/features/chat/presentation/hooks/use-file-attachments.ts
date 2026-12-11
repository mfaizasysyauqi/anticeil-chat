import type { Colony, ColonyAttachment, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { processFilesBatch } from '@/features/chat-input/index';

export interface UseFileAttachmentsOptions {
  activeChannel: ColonyChannel | null;
  activeColony: Colony | null;
  stagedAttachments: ColonyAttachment[];
  setStagedAttachments: React.Dispatch<React.SetStateAction<ColonyAttachment[]>>;
}

export function useFileAttachments({
  activeChannel,
  activeColony,
  stagedAttachments,
  setStagedAttachments,
}: UseFileAttachmentsOptions) {
  return (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const isDmChannel = Boolean(
      activeChannel?.category === 'DIRECT MESSAGES' ||
        activeChannel?.id?.startsWith('dm-') ||
        activeChannel?.id?.startsWith('gdm-'),
    );
    processFilesBatch(
      e.target.files,
      stagedAttachments.length,
      (newAtt) => setStagedAttachments((prev) => [...prev, newAtt as ColonyAttachment]),
      () => {
        window.dispatchEvent(new CustomEvent('anticeil_too_many_uploads'));
      },
      {
        colonyBoostTier: activeColony?.boostTier || 0,
        retention: {
          scope:
            isDmChannel || !activeColony?.id || activeColony.id === 'anticeil'
              ? 'personal'
              : 'colony',
          colonyId: activeColony?.id,
          channelId: activeChannel?.id,
        },
      },
    );
    e.target.value = '';
  };
}
