import type { CallParticipant } from '@/features/voice/domain/entities/index';
import type { StageParticipant } from '@/features/voice/presentation/components/stage/stage-types';

export interface PartitionStageParticipantsOptions {
  userRole: 'moderator' | 'speaker' | 'audience';
  currentUser: {
    id?: string;
    imageUrl?: string | null;
  } | null | undefined;
  userName: string;
  isSpeakingLocal: boolean;
  isMuted: boolean;
  isVideoOff: boolean;
  isColonyAdminOrOwner: boolean;
  localStream: MediaStream | null;
  isHandRaised: boolean;
  participants: CallParticipant[];
  speakerUserIds: Set<string>;
  raisedHandUserIds: Set<string>;
}

export function partitionStageParticipants({
  userRole,
  currentUser,
  userName,
  isSpeakingLocal,
  isMuted,
  isVideoOff,
  isColonyAdminOrOwner,
  localStream,
  isHandRaised,
  participants,
  speakerUserIds,
  raisedHandUserIds,
}: PartitionStageParticipantsOptions): { speakers: StageParticipant[]; audience: StageParticipant[] } {
  const spkList: StageParticipant[] = [];
  const audList: StageParticipant[] = [];

  if (userRole === 'moderator' || userRole === 'speaker') {
    spkList.push({
      id: currentUser?.id || 'usr_me',
      name: userName,
      avatar: currentUser?.imageUrl,
      isSpeaking: Boolean(isSpeakingLocal && !isMuted),
      isMuted,
      isCameraOn: !isVideoOff,
      isModerator: isColonyAdminOrOwner,
      isLocal: true,
      stream: localStream,
    });
  } else {
    audList.push({
      id: currentUser?.id || 'usr_me',
      name: userName,
      avatar: currentUser?.imageUrl,
      isHandRaised,
      isLocal: true,
    });
  }

  participants.forEach((p) => {
    const isPeerSpeaker =
      speakerUserIds.has(p.userId || p.socketId) ||
      (userRole === 'moderator' && participants.length <= 4);

    if (isPeerSpeaker) {
      spkList.push({
        id: p.socketId,
        name: p.userName,
        avatar: p.userAvatar,
        isSpeaking: Boolean(p.isSpeaking),
        isMuted: !p.hasAudio,
        isCameraOn: p.hasVideo,
        isModerator: false,
        isLocal: false,
        stream: p.stream,
      });
    } else {
      audList.push({
        id: p.socketId,
        name: p.userName,
        avatar: p.userAvatar,
        isHandRaised: raisedHandUserIds.has(p.userId || p.socketId),
        isLocal: false,
      });
    }
  });

  return { speakers: spkList, audience: audList };
}
