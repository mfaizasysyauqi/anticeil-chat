import React, { useEffect, useState } from 'react';
import type { ChatInputBarProps } from '@/features/chat-input/presentation/components/chat-input-types';
import { processFilesBatch } from '@/features/chat-input/utils/attachment';

export type UseChatInputAttachmentsParams = Pick<
  ChatInputBarProps,
  'activeChannel' | 'activeColony' | 'stagedAttachment' | 'setStagedAttachment' | 'stagedAttachments' | 'setStagedAttachments'
>;

export function useChatInputAttachments({
  activeChannel,
  activeColony,
  stagedAttachment,
  setStagedAttachment,
  stagedAttachments,
  setStagedAttachments,
}: UseChatInputAttachmentsParams) {
  const [isTooManyUploadsOpen, setIsTooManyUploadsOpen] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [editingAttachmentIdx, setEditingAttachmentIdx] = useState<number | null>(null);
  const [editingAttachmentName, setEditingAttachmentName] = useState<string>('');

  const attachmentsList = stagedAttachments && stagedAttachments.length > 0
    ? stagedAttachments
    : stagedAttachment
    ? [stagedAttachment]
    : [];

  useEffect(() => {
    const handleLimitEvent = () => setIsTooManyUploadsOpen(true);
    window.addEventListener('anticeil_too_many_uploads', handleLimitEvent);
    return () => window.removeEventListener('anticeil_too_many_uploads', handleLimitEvent);
  }, []);

  const removeAttachment = (index: number) => {
    if (setStagedAttachments) {
      setStagedAttachments((prev) => prev.filter((_, i) => i !== index));
    }
    if (index === 0 && setStagedAttachment) {
      setStagedAttachment(null);
    }
    if (editingAttachmentIdx === index) {
      setEditingAttachmentIdx(null);
    }
  };

  const toggleSpoiler = (index: number) => {
    if (setStagedAttachments) {
      setStagedAttachments((prev) =>
        prev.map((item, i) => (i === index ? { ...item, isSpoiler: !item.isSpoiler } : item))
      );
    }
  };

  const saveRename = (index: number) => {
    const trimmed = editingAttachmentName.trim();
    if (trimmed && setStagedAttachments) {
      setStagedAttachments((prev) =>
        prev.map((item, i) => (i === index ? { ...item, name: trimmed } : item))
      );
    }
    setEditingAttachmentIdx(null);
  };

  const getRetentionOptions = () => {
    const isDmChannel = Boolean(
      activeChannel?.category === 'DIRECT MESSAGES' ||
        activeChannel?.id?.startsWith('dm-') ||
        activeChannel?.id?.startsWith('gdm-'),
    );
    return {
      scope: (isDmChannel || !activeColony?.id || activeColony.id === 'anticeil'
        ? 'personal'
        : 'colony') as 'personal' | 'colony',
      colonyId: activeColony?.id,
      channelId: activeChannel?.id,
    };
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const files = e.clipboardData?.files;
    if (files && files.length > 0) {
      e.preventDefault();
      processFilesBatch(
        files,
        attachmentsList.length,
        (newAtt) => {
          if (setStagedAttachments) {
            setStagedAttachments((prev) => [...prev, newAtt]);
          } else {
            setStagedAttachment(newAtt);
          }
        },
        () => setIsTooManyUploadsOpen(true),
        { colonyBoostTier: activeColony?.boostTier || 0, retention: getRetentionOptions() }
      );
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingOver(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      processFilesBatch(
        files,
        attachmentsList.length,
        (newAtt) => {
          if (setStagedAttachments) {
            setStagedAttachments((prev) => [...prev, newAtt]);
          } else {
            setStagedAttachment(newAtt);
          }
        },
        () => setIsTooManyUploadsOpen(true),
        { colonyBoostTier: activeColony?.boostTier || 0, retention: getRetentionOptions() }
      );
    }
  };

  return {
    attachmentsList,
    isTooManyUploadsOpen,
    setIsTooManyUploadsOpen,
    isDraggingOver,
    editingAttachmentIdx,
    setEditingAttachmentIdx,
    editingAttachmentName,
    setEditingAttachmentName,
    removeAttachment,
    toggleSpoiler,
    saveRename,
    handlePaste,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
}
