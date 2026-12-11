import { useEffect, useState } from 'react';
import { isVoiceE2eeEnabled, deriveVoiceVerificationCode } from '@/shared/crypto/e2ee';
import type { CallParticipant } from '@/features/voice/domain/entities/index';

export interface UseVoiceVerificationCodeOptions {
  isCallActive: boolean;
  channelId: string;
  currentUserId: string;
  participants: CallParticipant[];
  isLivekitE2eeActive: boolean;
}

export function useVoiceVerificationCode({
  isCallActive,
  channelId,
  currentUserId,
  participants,
  isLivekitE2eeActive,
}: UseVoiceVerificationCodeOptions) {
  const isVoiceE2eeActive = Boolean(isVoiceE2eeEnabled() && isLivekitE2eeActive);
  const voiceTransportMode: 'dave_e2ee' | 'dtls_srtp' | 'disabled' = !isVoiceE2eeEnabled()
    ? 'disabled'
    : isLivekitE2eeActive
      ? 'dave_e2ee'
      : 'dtls_srtp';
  const [voiceVerificationCode, setVoiceVerificationCode] = useState('');

  useEffect(() => {
    if (!isCallActive || !isVoiceE2eeActive) {
      setVoiceVerificationCode('');
      return;
    }
    let cancelled = false;
    const participantKeys = [
      currentUserId,
      ...participants.map((p) => p.userId || p.socketId),
    ];
    void deriveVoiceVerificationCode(channelId, participantKeys).then((code) => {
      if (!cancelled) setVoiceVerificationCode(code);
    });
    return () => {
      cancelled = true;
    };
  }, [isCallActive, isVoiceE2eeActive, channelId, currentUserId, participants]);

  return { isVoiceE2eeActive, voiceTransportMode, voiceVerificationCode };
}
