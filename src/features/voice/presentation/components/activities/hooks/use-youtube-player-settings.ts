import React, { useState } from 'react';
import { toast } from 'sonner';
import { Socket } from 'socket.io-client';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';
import {
  SPEED_OPTIONS,
  QUALITY_OPTIONS,
  CAPTION_OPTIONS,
} from '@/features/voice/presentation/components/activities/youtube-player-stage-options';

export interface UseYouTubePlayerSettingsParams {
  channel: ColonyChannel;
  canEdit: boolean;
  socket?: Socket | null;
  playerRef?: React.MutableRefObject<any>;
}

export function useYouTubePlayerSettings({
  channel,
  canEdit,
  socket,
  playerRef,
}: UseYouTubePlayerSettingsParams) {
  const { t } = useTranslation();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState<'main' | 'quality' | 'speed' | 'captions'>('main');
  const [currentQuality, setCurrentQuality] = useState<string>('hd1080');
  const [currentSpeed, setCurrentSpeed] = useState<number>(1);
  const [currentCaption, setCurrentCaption] = useState<string>('off');

  const getQualityLabel = (opt?: (typeof QUALITY_OPTIONS)[number]) =>
    opt ? (opt.value === 'auto' ? t('Otomatis') : opt.label) : '';
  const getSpeedLabel = (opt?: (typeof SPEED_OPTIONS)[number]) =>
    opt ? (opt.value === 1 ? t('Normal (1x)') : opt.label) : '';

  const handleSelectQuality = (val: string) => {
    setCurrentQuality(val);
    try {
      playerRef?.current?.setPlaybackQuality?.(val);
    } catch (e) {}
    const opt = QUALITY_OPTIONS.find((o) => o.value === val);
    toast.success(
      t('Kualitas video diatur ke {{quality}}', {
        quality: getQualityLabel(opt) || val,
      }),
    );
    setActiveSettingsTab('main');
  };

  const handleSelectSpeed = (val: number) => {
    setCurrentSpeed(val);
    try {
      playerRef?.current?.setPlaybackRate?.(val);
    } catch (e) {}
    if (canEdit && socket) {
      socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channel.id,
        action: 'YOUTUBE_RATE_CHANGE',
        payload: { rate: val },
      });
    }
    const opt = SPEED_OPTIONS.find((o) => o.value === val);
    toast.success(
      t('Kecepatan putar diatur ke {{speed}}', {
        speed: getSpeedLabel(opt) || `${val}x`,
      }),
    );
    setActiveSettingsTab('main');
  };

  const handleSelectCaption = (val: string) => {
    setCurrentCaption(val);
    try {
      if (val === 'off') {
        playerRef?.current?.unloadModule?.('captions');
      } else {
        playerRef?.current?.loadModule?.('captions');
        playerRef?.current?.setOption?.('captions', 'track', { languageCode: val });
      }
    } catch (e) {}
    const opt = CAPTION_OPTIONS.find((o) => o.value === val);
    toast.success(
      t('Teks subtitel diatur ke {{caption}}', {
        caption: opt ? t(opt.label) : val,
      }),
    );
    setActiveSettingsTab('main');
  };

  const currentQualityLabel =
    getQualityLabel(QUALITY_OPTIONS.find((o) => o.value === currentQuality)) || '1080p';
  const currentSpeedLabel =
    currentSpeed === 1
      ? t('Normal')
      : getSpeedLabel(SPEED_OPTIONS.find((o) => o.value === currentSpeed)) || `${currentSpeed}x`;
  const currentCaptionOption = CAPTION_OPTIONS.find((o) => o.value === currentCaption);
  const currentCaptionLabel = currentCaptionOption
    ? t(currentCaptionOption.label)
    : t('Tidak aktif');

  return {
    isSettingsOpen,
    setIsSettingsOpen,
    activeSettingsTab,
    setActiveSettingsTab,
    currentQuality,
    currentSpeed,
    currentCaption,
    currentQualityLabel,
    currentSpeedLabel,
    currentCaptionLabel,
    getQualityLabel,
    getSpeedLabel,
    handleSelectQuality,
    handleSelectSpeed,
    handleSelectCaption,
  };
}
