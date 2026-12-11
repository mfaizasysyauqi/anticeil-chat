import React from 'react';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { CreatePollModal } from '@/features/chat-input/presentation/components/create-poll-modal';
import { CustomScheduleModal } from '@/features/chat-input/presentation/components/custom-schedule-modal';
import type { ChatInputBarProps } from '@/features/chat-input/presentation/components/chat-input-types';

export interface ChatInputBarDialogsProps {
  isPollModalOpen: boolean;
  setIsPollModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onSubmitPoll: ChatInputBarProps['onSubmitPoll'];
  inputText: string;
  isCustomScheduleOpen: boolean;
  setIsCustomScheduleOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onScheduleMessage: ChatInputBarProps['onScheduleMessage'];
  isTooManyUploadsOpen: boolean;
  setIsTooManyUploadsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  t: ChatInputBarProps['t'];
}

export function ChatInputBarDialogs({
  isPollModalOpen,
  setIsPollModalOpen,
  onSubmitPoll,
  inputText,
  isCustomScheduleOpen,
  setIsCustomScheduleOpen,
  onScheduleMessage,
  isTooManyUploadsOpen,
  setIsTooManyUploadsOpen,
  t,
}: ChatInputBarDialogsProps) {
  return (
    <>
      {/* Create Poll Dialog (Discord Style) */}
      <CreatePollModal
        open={isPollModalOpen}
        onOpenChange={setIsPollModalOpen}
        onSubmitPoll={(question, options, allowMultiple, durationHours) => {
          onSubmitPoll?.(question, options, allowMultiple, durationHours);
        }}
        onSchedulePoll={() => {
          setIsPollModalOpen(false);
          setIsCustomScheduleOpen(true);
        }}
      />

      {/* Custom Schedule Dialog (connected to calendar DB) */}
      <CustomScheduleModal
        open={isCustomScheduleOpen}
        onOpenChange={setIsCustomScheduleOpen}
        currentText={inputText}
        onSchedule={async (date, text) => {
          await onScheduleMessage?.(date, text);
        }}
      />

      {/* Discord-style Too Many Uploads Dialog (Image 1) */}
      <SmallDialog
        open={isTooManyUploadsOpen}
        onOpenChange={setIsTooManyUploadsOpen}
        onClose={() => setIsTooManyUploadsOpen(false)}
        title={t('Too many uploads!')}
        description={t('You can only upload 10 files at a time!')}
        confirmLabel={t('Got It')}
        hideCancel={true}
        variant="default"
        onConfirm={() => setIsTooManyUploadsOpen(false)}
        showCloseButton={true}
      />
    </>
  );
}
