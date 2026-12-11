import { useMessageSchedule } from './message-actions/use-message-schedule';
import { useMessageMedia } from './message-actions/use-message-media';
import { useMessageCrud } from './message-actions/use-message-crud';
import { useMessageSend } from './message-actions/use-message-send';
import { useMessageVoiceNote } from './message-actions/use-message-voice-note';
import type { UseMessageActionsOptions } from './message-actions/types';

export function useMessageActions(options: UseMessageActionsOptions) {
  const { handleScheduleMessage, handleCreatePoll } = useMessageSchedule(options);
  const { handleSendSticker, handleSendGif, handleSendGift, handleSelectEmoji } = useMessageMedia(options);
  const { handleEditMessage, handleDeleteMessage, handleToggleReaction, handleTogglePin, handleJumpToMessage } = useMessageCrud(options);
  const handleSendMessage = useMessageSend(options);
  const handleSendVoiceNote = useMessageVoiceNote({ options, handleSendMessage });

  return {
    handleSendMessage,
    handleSendVoiceNote,
    handleScheduleMessage,
    handleCreatePoll,
    handleSendSticker,
    handleSendGif,
    handleSendGift,
    handleSelectEmoji,
    handleEditMessage,
    handleDeleteMessage,
    handleToggleReaction,
    handleTogglePin,
    handleJumpToMessage,
  };
}

export type { UseMessageActionsOptions } from './message-actions/types';
