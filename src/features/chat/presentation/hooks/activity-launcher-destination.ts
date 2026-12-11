import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

export function resolveActivityDestination({
  channels,
  setChannels,
  dmChannels,
  activeChannel,
  activeCallChannelId,
  activeColonyId,
  targetChannel,
  targetChannelId,
  targetColonyId,
  isDM,
  isVoiceOnlyApp,
  t,
}: {
  channels: ColonyChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  dmChannels: ColonyChannel[];
  activeChannel: ColonyChannel | null;
  activeCallChannelId: string | null;
  activeColonyId: string;
  targetChannel: ColonyChannel | null | undefined;
  targetChannelId?: string;
  targetColonyId?: string;
  isDM: boolean | undefined;
  isVoiceOnlyApp: boolean;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  let voiceDest: ColonyChannel | null = null;

  if (isDM) {
    // In DM, the DM channel itself is the call/activity stage
    const dmId = targetChannelId || targetChannel?.id || 'dm-chat';
    let dmCh = channels.find((c) => c.id === dmId);
    if (!dmCh) {
      const fallbackDM: ColonyChannel = {
        id: dmId,
        name: targetChannel?.name || 'Direct Message',
        description: t('Direct Message ({{id}})', { id: dmId }),
        category: 'DIRECT MESSAGES',
        colonyId: 'anticeil',
        isDirectMessage: true,
        type: 'text',
      };
      dmCh = dmChannels.find((c) => c.id === dmId) || fallbackDM;
      setChannels((prev) => (prev.some((c) => c.id === dmId) ? prev : [...prev, dmCh!]));
    }
    voiceDest = dmCh || null;
  } else {
    // In Server:
    // If launching or joining inside a text channel (e.g. #general), keep the activity
    // embedded directly in that text channel in split view.
    // Never jump away to a voice channel!
    if (targetChannelId) {
      const found = channels.find((c) => c.id === targetChannelId);
      voiceDest =
        found ||
        ({
          id: targetChannelId,
          name: isVoiceOnlyApp ? 'General' : 'Channel',
          type: isVoiceOnlyApp ? 'voice' : 'text',
          colonyId: targetColonyId || activeColonyId,
        } as ColonyChannel);
      if (targetColonyId && voiceDest) {
        voiceDest.colonyId = targetColonyId;
      }
      if (!found && voiceDest) {
        setChannels((prev) =>
          prev.some((c) => c.id === voiceDest!.id) ? prev : [...prev, voiceDest!],
        );
      }
    } else if (isVoiceOnlyApp) {
      const colonyId = targetColonyId || activeColonyId || 'anticeil';
      const activeVoice = activeCallChannelId
        ? channels.find((c) => c.id === activeCallChannelId && c.type === 'voice')
        : null;
      voiceDest =
        activeVoice ||
        channels.find((c) => (c.colonyId || 'anticeil') === colonyId && c.type === 'voice') ||
        channels.find((c) => c.type === 'voice') ||
        null;
    } else if (activeChannel && activeChannel.type !== 'voice') {
      voiceDest = activeChannel;
    } else if (activeCallChannelId) {
      voiceDest = channels.find((c) => c.id === activeCallChannelId) || null;
    } else {
      voiceDest =
        targetChannel ||
        activeChannel ||
        channels.find(
          (c) =>
            (c.colonyId || 'anticeil') === (activeColonyId || 'anticeil') &&
            c.type !== 'voice',
        ) ||
        channels.find((c) => c.type !== 'voice') ||
        channels[0] ||
        null;
    }
  }

  return voiceDest;
}
