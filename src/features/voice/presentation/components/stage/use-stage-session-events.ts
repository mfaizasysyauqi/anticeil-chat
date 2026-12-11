import React, { useEffect } from 'react';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import type { StageViewProps } from '@/features/voice/presentation/components/stage/stage-types';

export interface UseStageSessionEventsParams {
  channel: StageViewProps['channel'];
  currentUser?: StageViewProps['currentUser'];
  socket?: StageViewProps['socket'];
  t: (text: string, params?: Record<string, any>) => string;
  setStageStatus: React.Dispatch<React.SetStateAction<'waiting' | 'live'>>;
  setStageTopic: React.Dispatch<React.SetStateAction<string>>;
  setNewTopicInput: React.Dispatch<React.SetStateAction<string>>;
  setRaisedHandUserIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  setUserRole: React.Dispatch<React.SetStateAction<'moderator' | 'speaker' | 'audience'>>;
  setSpeakerUserIds: React.Dispatch<React.SetStateAction<Set<string>>>;
}

export function useStageSessionEvents({
  channel,
  currentUser,
  socket,
  t,
  setStageStatus,
  setStageTopic,
  setNewTopicInput,
  setRaisedHandUserIds,
  setUserRole,
  setSpeakerUserIds,
}: UseStageSessionEventsParams) {
  useEffect(() => {
    let isMounted = true;
    api
      .get(`/v1/colony/channels/${channel.id}/stage`)
      .then((res: any) => {
        if (isMounted && res) {
          if (res.status === 'live' || res.status === 'waiting') {
            setStageStatus(res.status);
          }
          if (res.topic) {
            setStageTopic(res.topic);
            setNewTopicInput(res.topic);
          }
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [channel.id]);

  useEffect(() => {
    if (!socket) return;
    const handleStageEvent = (event: any) => {
      if (!event || event.channelId !== channel.id) return;
      if (event.action === 'STAGE_START') {
        setStageStatus('live');
        if (event.topic) {
          setStageTopic(event.topic);
          setNewTopicInput(event.topic);
        }
        toast.info(t('Stage telah dimulai: {{topic}}', { topic: event.topic || channel.name }));
      } else if (event.action === 'STAGE_END') {
        setStageStatus('waiting');
        toast.info(t('Stage telah diakhiri oleh moderator'));
      } else if (event.action === 'STAGE_TOPIC_CHANGE') {
        if (event.topic) {
          setStageTopic(event.topic);
          setNewTopicInput(event.topic);
        }
      } else if (event.action === 'STAGE_HAND_RAISE') {
        setRaisedHandUserIds((prev) => {
          const next = new Set(prev);
          if (event.isHandRaised) {
            next.add(event.userId);
          } else {
            next.delete(event.userId);
          }
          return next;
        });
      } else if (event.action === 'STAGE_SPEAKER_PROMOTE') {
        if (event.userId === currentUser?.id) {
          setUserRole('speaker');
          toast.success(t('Anda telah dipromosikan menjadi pembicara!'));
        }
        setSpeakerUserIds((prev) => new Set([...prev, event.userId]));
      } else if (event.action === 'STAGE_SPEAKER_DEMOTE') {
        if (event.userId === currentUser?.id) {
          setUserRole('audience');
          toast.info(t('Anda kembali menjadi audiens'));
        }
        setSpeakerUserIds((prev) => {
          const next = new Set(prev);
          next.delete(event.userId);
          return next;
        });
      }
    };

    socket.on('COMMUNITY_STAGE_EVENT', handleStageEvent);
    return () => {
      socket.off('COMMUNITY_STAGE_EVENT', handleStageEvent);
    };
  }, [socket, channel.id, currentUser?.id, t]);
}
