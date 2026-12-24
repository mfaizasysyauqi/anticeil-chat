import { appPathname, withAppBase } from '@/shared/utils/app-base';
import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { Colony, ColonyChannel, ColonyMember } from '@/core/types';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import { channelsApi as channelApi } from '@/shared/api/channels/channels-api';
import { extractInviteCode } from '@/shared/api/colonies/colonies-api';
import { saveStoredColonies } from '@/shared/contracts/colonies/colony';
import { toast } from 'sonner';

interface UseColonyCreateJoinOptions {
  colonies: Colony[];
  setColonies: React.Dispatch<React.SetStateAction<Colony[]>>;
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  setActiveCallChannelId?: (id: string | null) => void;
  setIsCallPiP?: (val: boolean) => void;
  setSelectedAntAppId?: (id: string | null) => void;
  setIsAntAppOpen?: (val: boolean) => void;
  setMembers?: React.Dispatch<React.SetStateAction<ColonyMember[]>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useColonyCreateJoin({
  colonies,
  setColonies,
  setChannels,
  setActiveColonyId,
  setActiveChannelId,
  setActiveCallChannelId,
  setIsCallPiP,
  setSelectedAntAppId,
  setIsAntAppOpen,
  setMembers,
  t,
}: UseColonyCreateJoinOptions) {
  const { mutateAsync: createColonyAsync } = useMutation({
    mutationFn: (payload: Parameters<typeof colonyApi.createColony>[0]) =>
      colonyApi.createColony(payload),
  });
  const createColony = (payload: Parameters<typeof colonyApi.createColony>[0]) =>
    createColonyAsync(payload);

  const { mutateAsync: getChannelsAsync } = useMutation({
    mutationFn: (hubId: string) => channelApi.getChannels(hubId),
  });
  const getChannels = (hubId: string) => getChannelsAsync(hubId);

  const { mutateAsync: useTemplateAsync } = useMutation({
    mutationFn: (params: { code: string; body: Parameters<typeof colonyApi.useTemplate>[1] }) =>
      colonyApi.useTemplate(params.code, params.body),
  });
  const useTemplate = (code: string, body: Parameters<typeof colonyApi.useTemplate>[1]) =>
    useTemplateAsync({ code, body });

  const { mutateAsync: joinHubAsync } = useMutation({
    mutationFn: (params: {
      code: string;
      captchaProof?: Parameters<typeof colonyApi.joinHub>[2];
    }) => colonyApi.joinHub(params.code, undefined, params.captchaProof),
  });
  const joinHub = (code: string, captchaProof?: Parameters<typeof colonyApi.joinHub>[2]) =>
    joinHubAsync({ code, captchaProof });
  // Create / Join Server Modal
  const [isCreateHubOpen, setIsCreateHubOpen] = useState(false);
  const [newHubName, setNewHubName] = useState('');
  const [newHubDesc, setNewHubDesc] = useState('');
  const [newHubIconUrl, setNewHubIconUrl] = useState('');
  const [newHubIsPublic, setNewHubIsPublic] = useState(true);
  const [joinInviteCode, setJoinInviteCode] = useState('');
  const [isJoiningColony, setIsJoiningColony] = useState(false);
  const [pendingInvitePreviewCode, setPendingInvitePreviewCode] = useState<string | null>(null);

  // Create Server Submit
  const isCreatingHubRef = useRef(false);

  const handleCreateHubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHubName.trim() || isCreatingHubRef.current) return;

    isCreatingHubRef.current = true;

    try {
      const createdHub = await createColony({
        name: newHubName.trim(),
        description: newHubDesc.trim() || undefined,
        iconUrl: newHubIconUrl || undefined,
        isPublic: newHubIsPublic,
        visibility: newHubIsPublic ? 'public' : 'private',
      });

      const updatedHubs = [...colonies.filter((h) => h.id !== createdHub.id), createdHub];
      setColonies(updatedHubs);
      saveStoredColonies(updatedHubs);
      if (setMembers) setMembers([]);
      setActiveColonyId(createdHub.id);

      let colonyChannels = await getChannels(createdHub.id);
      if (!colonyChannels || colonyChannels.length === 0) {
        const [defaultCh, defaultVoice] = await Promise.all([
          channelApi.createChannel({
            name: 'general',
            description: t('Saluran obrolan umum untuk colony {{colony}}', { colony: createdHub.name }),
            category: 'CHANNELS',
            colonyId: createdHub.id,
            type: 'text',
          }),
          channelApi.createChannel({
            name: 'General',
            description: t('Saluran suara & video untuk colony {{colony}}', { colony: createdHub.name }),
            category: 'CHANNELS',
            colonyId: createdHub.id,
            type: 'voice',
          }),
        ]);
        colonyChannels = [defaultCh, defaultVoice];
      }
      setChannels((prev) => [...prev.filter((c) => c.colonyId !== createdHub.id), ...colonyChannels]);
      setActiveChannelId(colonyChannels[0].id);

      setIsCreateHubOpen(false);
      setNewHubName('');
      setNewHubDesc('');
      setNewHubIconUrl('');
      setNewHubIsPublic(true);
      toast.success(t('Colony baru berhasil dibuat!'));
    } catch (err) {
      console.warn('createColony failed', err);
      toast.error(t('Gagal membuat colony. Coba lagi.'));
    } finally {
      isCreatingHubRef.current = false;
    }
  };

  // Join Server via Invite Code/Link
  const handleJoinColony = async (
    codeToJoin?: string,
    captchaProof?: { challengeToken?: string; challengeAnswer?: string },
  ): Promise<{ captchaRequired?: boolean; challenge?: { challengeToken: string; prompt: string } } | void> => {
    const rawCode = (codeToJoin || joinInviteCode).trim();
    if (!rawCode) {
      toast.error(t('Masukkan kode atau link undangan yang valid.'));
      return;
    }

    let code = extractInviteCode(rawCode) || rawCode;
    if (rawCode.includes('template=')) {
      code = rawCode.split('template=')[1].split('&')[0];
    }

    try {
      setIsJoiningColony(true);

      // Template Blueprint Instantiation
      if (code.startsWith('tpl-')) {
        const instantiatedHub = await useTemplate(code, {
          name: newHubName.trim() || undefined,
        });
        const updatedHubs = [...colonies.filter((h) => h.id !== instantiatedHub.id), instantiatedHub];
        setColonies(updatedHubs);
        saveStoredColonies(updatedHubs);
        setActiveColonyId(instantiatedHub.id);

        const colonyChannels = await getChannels(instantiatedHub.id);
        if (colonyChannels && colonyChannels.length > 0) {
          setChannels((prev) => [...prev.filter((c) => c.colonyId !== instantiatedHub.id), ...colonyChannels]);
          setActiveChannelId(colonyChannels[0].id);
        }

        setIsCreateHubOpen(false);
        setJoinInviteCode('');
        toast.success(t('Berhasil membuat colony baru dari blueprint template!'));
        return;
      }

      const joinedHub = await joinHub(code, captchaProof);
      setColonies((prev) => {
        const next = [...prev.filter((h) => h.id !== joinedHub.id), joinedHub];
        saveStoredColonies(next);
        return next;
      });
      setActiveColonyId(joinedHub.id);

      let targetChannelId: string | null = null;
      const colonyChannels = await getChannels(joinedHub.id);
      if (colonyChannels && colonyChannels.length > 0) {
        setChannels((prev) => [...prev.filter((c) => c.colonyId !== joinedHub.id), ...colonyChannels]);
        const pathParts = appPathname().split('/').filter(Boolean);
        const pathChannel = pathParts[0] === 'channels' && pathParts[2] && pathParts[2] !== '@me' ? pathParts[2] : null;
        const targetChannelParam = new URLSearchParams(window.location.search).get('channel') || pathChannel;
        const targetActivityParam = new URLSearchParams(window.location.search).get('activity');
        if (targetActivityParam) {
          const normalizedAct = targetActivityParam === 'youtube' ? 'watch-together' : targetActivityParam;
          setSelectedAntAppId?.(normalizedAct);
          setIsAntAppOpen?.(true);
        }
        let matchedChannel = targetChannelParam ? colonyChannels.find((c) => c.id === targetChannelParam) : null;
        if (!matchedChannel && targetActivityParam) {
          matchedChannel = colonyChannels.find((c) => c.type === 'voice');
        }
        const chosenChannel = matchedChannel || colonyChannels[0];
        targetChannelId = chosenChannel.id;
        setActiveChannelId(chosenChannel.id);
        if (chosenChannel.type === 'voice') {
          setActiveCallChannelId?.(chosenChannel.id);
          setIsCallPiP?.(false);
        }
      }

      setIsCreateHubOpen(false);
      setPendingInvitePreviewCode(null);
      setJoinInviteCode('');
      try {
        sessionStorage.removeItem('anticeil_pending_invite');
        sessionStorage.removeItem('anticeil_auto_join_invite');
      } catch {}
      toast.success(t('Berhasil bergabung ke server {{colony}}!', { colony: joinedHub.name }));

      const url = new URL(window.location.href);
      if (url.pathname.toLowerCase().startsWith('/invite') || url.searchParams.has('invite')) {
        url.searchParams.delete('invite');
        url.searchParams.delete('hub');
        url.searchParams.delete('colony');
        const nextPath = `/channels/${joinedHub.id}${targetChannelId ? `/${targetChannelId}` : ''}`;
        window.history.replaceState({}, '', withAppBase(nextPath) + (url.search ? url.search : ''));
      }
    } catch (err: any) {
      if ((err?.code === 'CAPTCHA_REQUIRED' || err?.data?.error === 'CAPTCHA_REQUIRED') && err?.data?.challenge) {
        toast.warning(err?.message || t('Verifikasi anti-bot diperlukan sebelum bergabung.'));
        return { captchaRequired: true, challenge: err.data.challenge };
      }
      toast.error(err?.message || t('Kode undangan tidak valid atau colony tidak ditemukan.'));
    } finally {
      setIsJoiningColony(false);
    }
  };

  return {
    isCreateHubOpen,
    setIsCreateHubOpen,
    newHubName,
    setNewHubName,
    newHubDesc,
    setNewHubDesc,
    newHubIconUrl,
    setNewHubIconUrl,
    newHubIsPublic,
    setNewHubIsPublic,
    joinInviteCode,
    setJoinInviteCode,
    isJoiningColony,
    pendingInvitePreviewCode,
    setPendingInvitePreviewCode,
    handleCreateHubSubmit,
    handleJoinColony,
  };
}
