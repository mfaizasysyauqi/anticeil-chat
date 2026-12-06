import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { Socket } from 'socket.io-client';
import {
  Languages,
  Mic,
  Square,
  Volume2,
  VolumeX,
  Send,
  Copy,
  Check,
  RotateCcw,
  ArrowLeftRight,
  Loader2,
  Radio,
  Users,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import type { ColonyChannel } from '@/chat/chat-types';
import { getStoredAiConfig, getProviderMeta } from '@/features/atlas-agent/services/ai-storage';
import { executeAtlasAgentCommand } from '@/features/atlas-agent/services/atlas-agent-service';
import { AtlasModelSelector } from '@/features/atlas-agent/components/atlas-model-selector';
import { transcribeAudioWithActiveProvider } from '@/features/voice/services/whisper-service';
import {
  type TtsEngine,
  getStoredElevenLabsKey,
  saveStoredElevenLabsKey,
  speakWithTtsEngine,
  playAudioBase64,
  stopTtsPlayback,
} from '@/features/voice/services/tts-service';
import {
  atlasVoiceApi,
  isBackendUnavailableError,
  type AtlasDubEntry,
  type AtlasDubPreferences,
} from '@/features/voice/api/atlas-voice-api';
import {
  useAudioCaptureRecorder,
  type AudioCaptureSource,
} from '@/features/voice/hooks/use-audio-capture-recorder';
import type { CallParticipant } from '@/features/voice/types';

export interface AtlasLiveDubStageProps {
  channel?: ColonyChannel | null;
  socket?: Socket | null;
  currentUser?: { id?: string; firstName?: string; lastName?: string; email?: string } | null;
  currentUserName?: string;
  participants?: CallParticipant[];
}

const LANGUAGES = [
  { code: 'id', bcp47: 'id-ID', label: 'Bahasa Indonesia' },
  { code: 'en', bcp47: 'en-US', label: 'English' },
  { code: 'ja', bcp47: 'ja-JP', label: 'Japanese (日本語)' },
  { code: 'ko', bcp47: 'ko-KR', label: 'Korean (한국어)' },
  { code: 'zh', bcp47: 'zh-CN', label: 'Mandarin (中文)' },
  { code: 'ar', bcp47: 'ar-SA', label: 'Arabic (العربية)' },
  { code: 'es', bcp47: 'es-ES', label: 'Spanish (Español)' },
  { code: 'fr', bcp47: 'fr-FR', label: 'French (Français)' },
  { code: 'de', bcp47: 'de-DE', label: 'German (Deutsch)' },
] as const;

const LOCAL_DUB_FALLBACK_KEY = 'anticeil_atlas_live_dub_v1';

export function AtlasLiveDubStage({
  channel,
  socket,
  currentUser,
  currentUserName,
  participants = [],
}: AtlasLiveDubStageProps) {
  const { t } = useTranslation();
  const channelId = channel?.id || 'standalone';
  const myUserId = currentUser?.id || '';
  const myDisplayName =
    currentUserName ||
    [currentUser?.firstName, currentUser?.lastName].filter(Boolean).join(' ').trim() ||
    currentUser?.email?.split('@')[0] ||
    t('Saya');

  const [sourceLang, setSourceLang] = useState<string>('id');
  const [targetLang, setTargetLang] = useState<string>('en');
  const [autoDubEnabled, setAutoDubEnabled] = useState(true);
  const [autoVadEnabled, setAutoVadEnabled] = useState(false);
  const [broadcastToCall, setBroadcastToCall] = useState(true);
  const [listenToPeers, setListenToPeers] = useState(true);
  const [ttsEngine, setTtsEngine] = useState<TtsEngine>('browser');
  const [elevenLabsKey, setElevenLabsKey] = useState(() => getStoredElevenLabsKey());

  const [captureSource, setCaptureSource] = useState<'mic' | 'peers'>('mic');
  const [textInput, setTextInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isLoadingState, setIsLoadingState] = useState(true);
  const [history, setHistory] = useState<AtlasDubEntry[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [aiConfig, setAiConfig] = useState(() => getStoredAiConfig());
  const providerMeta = getProviderMeta(aiConfig.provider);

  const hasRemoteCallAudio = useMemo(
    () => participants.some((p) => p.hasAudio && p.stream?.getAudioTracks().some((tr) => tr.readyState === 'live')),
    [participants],
  );

  const autoDubRef = useRef(autoDubEnabled);
  autoDubRef.current = autoDubEnabled;
  const listenToPeersRef = useRef(listenToPeers);
  listenToPeersRef.current = listenToPeers;
  const ttsEngineRef = useRef(ttsEngine);
  ttsEngineRef.current = ttsEngine;
  const elevenLabsKeyRef = useRef(elevenLabsKey);
  elevenLabsKeyRef.current = elevenLabsKey;
  const openAiKeyRef = useRef(aiConfig.provider === 'openai' ? aiConfig.apiKey : undefined);
  openAiKeyRef.current = aiConfig.provider === 'openai' ? aiConfig.apiKey : undefined;

  useEffect(() => {
    return () => {
      stopTtsPlayback();
    };
  }, []);

  // Hydrate persisted state from PostgreSQL (with local fallback)
  useEffect(() => {
    let active = true;
    setIsLoadingState(true);
    atlasVoiceApi
      .getDubState(channelId)
      .then((data) => {
        if (!active) return;
        const p = data.preferences;
        setSourceLang(p.sourceLang || 'id');
        setTargetLang(p.targetLang || 'en');
        setAutoDubEnabled(p.autoDubEnabled ?? true);
        setAutoVadEnabled(p.autoVadEnabled ?? false);
        setBroadcastToCall(p.broadcastToCall ?? true);
        setListenToPeers(p.listenToPeers ?? true);
        setTtsEngine(p.ttsEngine || 'browser');
        if (p.elevenLabsKey) {
          setElevenLabsKey(p.elevenLabsKey);
          saveStoredElevenLabsKey(p.elevenLabsKey);
        }
        setHistory(Array.isArray(data.history) ? data.history : []);
      })
      .catch(() => {
        if (!active) return;
        try {
          const raw = localStorage.getItem(`${LOCAL_DUB_FALLBACK_KEY}_${channelId}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) setHistory(parsed);
          }
        } catch {}
      })
      .finally(() => {
        if (active) setIsLoadingState(false);
      });

    return () => {
      active = false;
    };
  }, [channelId]);

  const persistPrefs = useCallback((patch: Partial<AtlasDubPreferences>) => {
    atlasVoiceApi.saveDubPreferences(patch).catch(() => {});
  }, []);

  const speakEntry = useCallback(async (entry: Pick<AtlasDubEntry, 'translatedText' | 'targetLang' | 'audioBase64' | 'audioMimeType'>) => {
    if (!entry.translatedText?.trim()) return;
    const langMeta = LANGUAGES.find((l) => l.code === entry.targetLang);
    try {
      if (entry.audioBase64) {
        await playAudioBase64(entry.audioBase64, entry.audioMimeType || 'audio/mpeg');
        return;
      }
      await speakWithTtsEngine({
        text: entry.translatedText,
        bcp47Lang: langMeta?.bcp47 || entry.targetLang,
        engine: ttsEngineRef.current,
        elevenLabsKey: elevenLabsKeyRef.current,
        openAiKey: openAiKeyRef.current,
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memutar suara dubbing.'));
    }
  }, [t]);

  // Real-time Socket.IO subscription for Voice Channel peers
  useEffect(() => {
    if (!socket || !channel?.id) return;

    const handleDubSocketEvent = (data: {
      channelId?: string;
      fromSocketId?: string;
      fromUserId?: string;
      action: string;
      payload?: any;
    }) => {
      if (!data) return;
      if (data.channelId && data.channelId !== channel.id) return;

      if (data.action === 'ATLAS_LIVE_DUB_ENTRY') {
        const entry = data.payload?.entry as AtlasDubEntry | undefined;
        if (!entry || !entry.id) return;
        const isLocal =
          (data.fromSocketId && data.fromSocketId === socket.id) ||
          (myUserId && (data.fromUserId === myUserId || entry.speakerId === myUserId));
        if (isLocal) return;

        const remoteEntry: AtlasDubEntry = { ...entry, isRemote: true };
        setHistory((prev) => [remoteEntry, ...prev.filter((i) => i.id !== remoteEntry.id)].slice(0, 100));

        if (listenToPeersRef.current && autoDubRef.current) {
          void speakEntry(remoteEntry);
        }
      } else if (data.action === 'ATLAS_LIVE_DUB_SYNC_STATE') {
        const entries = Array.isArray(data.payload?.entries) ? data.payload.entries : [];
        if (entries.length > 0) {
          setHistory((prev) => {
            const existingIds = new Set(prev.map((i) => i.id));
            const additions = entries
              .filter((e: any) => e?.id && !existingIds.has(e.id))
              .map((e: any) => ({ ...e, isRemote: e.speakerId !== myUserId }));
            return additions.length > 0 ? [...additions, ...prev].slice(0, 100) : prev;
          });
        }
      } else if (data.action === 'ATLAS_LIVE_DUB_CLEAR') {
        setHistory((prev) => prev.filter((item) => !item.isRemote));
      }
    };

    socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', handleDubSocketEvent);
    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'ATLAS_LIVE_DUB_QUERY_STATE',
    });

    return () => {
      socket.off('COMMUNITY_CALL_ACTIVITY_EVENT', handleDubSocketEvent);
    };
  }, [socket, channel?.id, myUserId, speakEntry]);

  const translateAndDub = useCallback(
    async (inputText: string, overrideSpeakerName?: string) => {
      const clean = inputText.trim();
      if (!clean) return;

      const srcMeta = LANGUAGES.find((l) => l.code === sourceLang);
      const tgtMeta = LANGUAGES.find((l) => l.code === targetLang);
      const effectiveSpeaker =
        overrideSpeakerName || (captureSource === 'peers' ? t('Lawan Bicara (Call)') : myDisplayName);

      setIsProcessing(true);
      try {
        let entry: AtlasDubEntry;
        let audioBase64: string | undefined;
        let audioMimeType: string | undefined;

        try {
          const serverRes = await atlasVoiceApi.translateAndDub({
            text: clean,
            sourceLang,
            targetLang,
            channelId,
            speakerName: effectiveSpeaker,
            ttsEngine,
            generateAudio: autoDubEnabled && (ttsEngine === 'openai' || ttsEngine === 'elevenlabs'),
            provider: aiConfig.provider,
            model: aiConfig.model,
            apiKey: aiConfig.apiKey,
            baseUrl: aiConfig.baseUrl,
            elevenLabsKey,
          });
          entry = {
            ...serverRes.entry,
            speakerId: myUserId || undefined,
            audioBase64: serverRes.audioBase64,
            audioMimeType: serverRes.audioMimeType,
          };
          audioBase64 = serverRes.audioBase64;
          audioMimeType = serverRes.audioMimeType;
          if (serverRes.ttsWarning) {
            toast.warning(serverRes.ttsWarning);
          }
        } catch (err: any) {
          if (!isBackendUnavailableError(err)) {
            throw err;
          }
          // Strictly offline direct fallback
          const prompt = [
            `Translate the following spoken text from ${srcMeta?.label || sourceLang} to ${tgtMeta?.label || targetLang}.`,
            'Return ONLY the natural translated sentence ready to be spoken aloud. Do not add quotes, notes, or explanations.',
            `Text: ${clean}`,
          ].join('\n');

          const res = await executeAtlasAgentCommand({
            messages: [
              {
                id: `tr_${Date.now()}`,
                role: 'user',
                content: prompt,
                createdAt: new Date().toISOString(),
              },
            ],
            context: { colonies: [], channels: [], friends: [], apps: [] },
            config: aiConfig,
            systemPromptOverride:
              'You are a real-time speech translator. Output ONLY the natural translated text ready to be spoken aloud, with no quotes, notes, or explanations.',
            disableTools: true,
          });

          const translated = (res.replyText || '').trim();
          if (
            !translated ||
            translated.startsWith('API Key untuk') ||
            translated.startsWith('Gagal menghubungi') ||
            translated.startsWith('Koneksi jaringan')
          ) {
            throw new Error(translated || t('Gagal menerjemahkan suara.'));
          }

          entry = {
            id: `dub_${Date.now()}`,
            channelId,
            sourceText: clean,
            translatedText: translated,
            sourceLang,
            targetLang,
            speakerName: effectiveSpeaker,
            speakerId: myUserId || undefined,
            ttsEngine,
            createdAt: new Date().toISOString(),
          };
        }

        setHistory((prev) => {
          const next = [entry, ...prev.filter((i) => i.id !== entry.id)].slice(0, 100);
          try {
            localStorage.setItem(`${LOCAL_DUB_FALLBACK_KEY}_${channelId}`, JSON.stringify(next));
          } catch {}
          return next;
        });

        // Broadcast translated dub caption + audio to Voice Call peers
        if (broadcastToCall && socket && channel?.id) {
          socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
            channelId: channel.id,
            action: 'ATLAS_LIVE_DUB_ENTRY',
            payload: {
              entry: {
                id: entry.id,
                sourceText: entry.sourceText,
                translatedText: entry.translatedText,
                sourceLang: entry.sourceLang,
                targetLang: entry.targetLang,
                speakerName: effectiveSpeaker,
                speakerId: myUserId,
                ttsEngine: entry.ttsEngine,
                createdAt: entry.createdAt,
                ...(audioBase64 && audioBase64.length < 400_000
                  ? { audioBase64, audioMimeType }
                  : {}),
              },
            },
          });
        }

        if (autoDubEnabled) {
          void speakEntry({ ...entry, audioBase64, audioMimeType });
        }
      } catch (err: any) {
        toast.error(err?.message || t('Gagal menerjemahkan suara.'));
      } finally {
        setIsProcessing(false);
      }
    },
    [
      aiConfig,
      autoDubEnabled,
      broadcastToCall,
      captureSource,
      channel?.id,
      channelId,
      elevenLabsKey,
      myDisplayName,
      myUserId,
      socket,
      sourceLang,
      speakEntry,
      t,
      targetLang,
      ttsEngine,
    ],
  );

  const {
    isRecording,
    audioLevel,
    startRecording,
    stopRecording,
  } = useAudioCaptureRecorder({
    participants,
    autoVad: autoVadEnabled,
    onSegmentReady: async (blob, source: AudioCaptureSource) => {
      setIsProcessing(true);
      try {
        const transcript = await transcribeAudioWithActiveProvider(blob, sourceLang, aiConfig);
        if (!transcript) {
          if (!autoVadEnabled) {
            toast.info(t('Suara tidak terdengar jelas. Coba ulangi.'));
          }
          setIsProcessing(false);
          return;
        }
        const spk = source === 'peers' ? t('Lawan Bicara (Call)') : myDisplayName;
        await translateAndDub(transcript, spk);
      } catch (err: any) {
        toast.error(err?.message || t('Gagal mentranskrip suara via Whisper.'));
        setIsProcessing(false);
      }
    },
    onTooShort: () => {
      toast.info(t('Rekaman terlalu singkat. Tahan bicara minimal 1 detik.'));
    },
    onError: (msg) => {
      toast.error(t(msg));
    },
  });

  const handleToggleCapture = async () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    const targetSrc: AudioCaptureSource = captureSource === 'peers' ? 'peers' : 'mic';
    const started = await startRecording(targetSrc);
    if (started) {
      toast.success(
        targetSrc === 'peers'
          ? t('Mendengarkan suara lawan bicara di call...')
          : autoVadEnabled
            ? t('Mode Hands-Free aktif — berbicara dengan jeda untuk auto-dub!')
            : t('Merekam suara Anda... Klik Stop untuk langsung translate & dub!'),
      );
    }
  };

  const handleSwapLanguages = () => {
    const nextSrc = targetLang;
    const nextTgt = sourceLang;
    setSourceLang(nextSrc);
    setTargetLang(nextTgt);
    persistPrefs({ sourceLang: nextSrc, targetLang: nextTgt });
  };

  const handleDeleteEntry = async (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    await atlasVoiceApi.deleteDubEntry(id).catch(() => {});
  };

  const handleClearHistory = async () => {
    setHistory([]);
    try {
      localStorage.removeItem(`${LOCAL_DUB_FALLBACK_KEY}_${channelId}`);
    } catch {}
    await atlasVoiceApi.clearDubHistory(channelId).catch(() => {});
    if (socket && channel?.id) {
      socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channel.id,
        action: 'ATLAS_LIVE_DUB_CLEAR',
      });
    }
  };

  const handleCopy = (item: AtlasDubEntry) => {
    navigator.clipboard.writeText(item.translatedText);
    setCopiedId(item.id);
    toast.success(t('Terjemahan disalin!'));
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
  };

  return (
    <div className="w-full h-full flex flex-col bg-background text-foreground overflow-hidden select-none">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-card shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-success/15 border border-success/30 flex items-center justify-center text-success-text shrink-0">
            <Languages className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-foreground truncate">
                {t('Atlas Live Dub')}
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-success/15 text-success-text border border-success/30 shrink-0">
                {t('{{provider}} + Whisper', { provider: providerMeta.shortName })}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {t('Bicara bahasa lokal → otomatis terjemah & dubbing suara ke bahasa target')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <AtlasModelSelector config={aiConfig} onConfigChange={setAiConfig} capability="fast" />
          <Button
            type="button"
            variant={autoDubEnabled ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              const next = !autoDubEnabled;
              setAutoDubEnabled(next);
              persistPrefs({ autoDubEnabled: next });
            }}
            className="h-7 text-xs gap-1.5 cursor-pointer"
          >
            {autoDubEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{autoDubEnabled ? t('Auto-Dub ON') : t('Auto-Dub OFF')}</span>
          </Button>
          {history.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearHistory}
              className="h-7 text-xs text-muted-foreground hover:text-destructive gap-1 cursor-pointer"
              title={t('Hapus Semua')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Language Pair, Capture Source & TTS Engine Bar */}
      <div className="px-4 py-2.5 border-b border-border bg-muted/30 space-y-2 shrink-0">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Select
            value={sourceLang}
            onValueChange={(val) => {
              if (val === targetLang) {
                setTargetLang(sourceLang);
                setSourceLang(val);
                persistPrefs({ sourceLang: val, targetLang: sourceLang });
              } else {
                setSourceLang(val);
                persistPrefs({ sourceLang: val });
              }
            }}
          >
            <SelectTrigger className="w-full min-w-0 h-8 text-xs bg-background border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.code} value={l.code} className="text-xs">
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={handleSwapLanguages}
            className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
            title={t('Tukar Bahasa')}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </Button>

          <Select
            value={targetLang}
            onValueChange={(val) => {
              if (val === sourceLang) {
                setSourceLang(targetLang);
                setTargetLang(val);
                persistPrefs({ sourceLang: targetLang, targetLang: val });
              } else {
                setTargetLang(val);
                persistPrefs({ targetLang: val });
              }
            }}
          >
            <SelectTrigger className="w-full min-w-0 h-8 text-xs bg-background border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.code} value={l.code} className="text-xs">
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Select
            value={ttsEngine}
            onValueChange={(v) => {
              const next = v as TtsEngine;
              setTtsEngine(next);
              persistPrefs({ ttsEngine: next });
            }}
          >
            <SelectTrigger className="h-7 flex-1 min-w-[165px] text-[11px] bg-background border-border">
              <Volume2 className="w-3 h-3 mr-1 text-success-text shrink-0" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="browser" className="text-xs">
                {t('Browser Voice (Microsoft / Google OS)')}
              </SelectItem>
              <SelectItem value="openai" className="text-xs">
                {t('OpenAI TTS (tts-1 · Natural)')}
              </SelectItem>
              <SelectItem value="elevenlabs" className="text-xs">
                {t('ElevenLabs (Multilingual v2)')}
              </SelectItem>
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant={autoVadEnabled ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => {
              const next = !autoVadEnabled;
              setAutoVadEnabled(next);
              persistPrefs({ autoVadEnabled: next });
            }}
            className="h-7 text-[11px] gap-1 cursor-pointer"
            title={t('Otomatis terjemahkan setiap jeda kalimat tanpa klik Stop')}
          >
            <Sparkles className="w-3 h-3 text-success-text" />
            <span>{autoVadEnabled ? t('Hands-Free ON') : t('Manual')}</span>
          </Button>

          {channel?.id && (
            <>
              <Button
                type="button"
                variant={broadcastToCall ? 'secondary' : 'outline'}
                size="sm"
                onClick={() => {
                  const next = !broadcastToCall;
                  setBroadcastToCall(next);
                  persistPrefs({ broadcastToCall: next });
                }}
                className="h-7 text-[11px] gap-1 cursor-pointer"
                title={t('Kirim subtitle & suara dub ke peserta Voice Channel')}
              >
                <Radio className={cn('w-3 h-3', broadcastToCall ? 'text-success-text' : 'text-muted-foreground')} />
                <span>{t('Sync Call')}</span>
              </Button>

              {hasRemoteCallAudio && (
                <Button
                  type="button"
                  variant={captureSource === 'peers' ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={() => {
                    if (isRecording) stopRecording();
                    setCaptureSource((s) => (s === 'mic' ? 'peers' : 'mic'));
                  }}
                  className="h-7 text-[11px] gap-1 cursor-pointer"
                  title={t('Pilih sumber audio: Mic Saya atau Lawan Bicara di Call')}
                >
                  <Users className="w-3 h-3 text-accent-cyan-text" />
                  <span>{captureSource === 'peers' ? t('Sumber: Call') : t('Sumber: Mic')}</span>
                </Button>
              )}
            </>
          )}
        </div>

        {ttsEngine === 'elevenlabs' && (
          <Input
            type="password"
            value={elevenLabsKey}
            onChange={(e) => {
              const v = e.target.value;
              setElevenLabsKey(v);
              saveStoredElevenLabsKey(v);
            }}
            onBlur={() => persistPrefs({ elevenLabsKey })}
            placeholder={t('ElevenLabs API Key...')}
            className="h-7 text-[11px] font-mono bg-background"
          />
        )}

        {isRecording && (
          <div className="flex items-center gap-2 pt-0.5">
            <span className="w-2 h-2 rounded-full bg-destructive animate-ping shrink-0" />
            <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-success transition-all duration-75"
                style={{ width: `${Math.max(4, audioLevel)}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-muted-foreground tabular-nums w-8 text-right">
              {audioLevel}%
            </span>
          </div>
        )}
      </div>

      {/* Translation Feed */}
      <ScrollArea className="flex-1 min-h-0 px-4 py-4">
        <div className="max-w-3xl mx-auto space-y-3">
          {isLoadingState && history.length === 0 ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t('Memuat riwayat terjemahan...')}</span>
            </div>
          ) : history.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-success/10 border border-success/20 flex items-center justify-center text-success-text mx-auto">
                <Languages className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-foreground">
                  {t('Siap Menerjemahkan & Dubbing Suara Anda')}
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {t('Pilih bahasa asal dan bahasa tujuan di atas, lalu tekan tombol Mikrofon untuk bicara atau ketik kalimat di bawah.')}
                </p>
              </div>
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-border bg-card p-3.5 space-y-2 shadow-xs select-text"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <div className="min-w-0 truncate">
                    {item.speakerName && (
                      <span
                        className={cn(
                          'font-bold mr-1.5',
                          item.isRemote ? 'text-accent-cyan-text' : 'text-success-text',
                        )}
                      >
                        {item.speakerName} ·
                      </span>
                    )}
                    <span className="uppercase font-bold mr-1">{item.sourceLang}:</span>
                    <span>{item.sourceText}</span>
                  </div>
                  {item.isRemote && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-cyan/10 text-accent-cyan-text border border-accent-cyan/20 shrink-0">
                      {t('Call Peer')}
                    </span>
                  )}
                </div>

                <div className="flex items-start justify-between gap-3 pt-1.5 border-t border-border/50">
                  <p className="text-sm font-semibold text-foreground leading-relaxed">
                    {item.translatedText}
                  </p>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => speakEntry(item)}
                      className="h-7 w-7 text-primary hover:bg-primary/10 cursor-pointer"
                      title={t('Putar Suara Dubbing')}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => handleCopy(item)}
                      className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer"
                      title={t('Salin Terjemahan')}
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-success-text" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </Button>
                    {!item.isRemote && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => handleDeleteEntry(item.id)}
                        className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
                        title={t('Hapus')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Bottom Mic + Text Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = textInput;
          if (!val.trim() || isProcessing) return;
          setTextInput('');
          void translateAndDub(val);
        }}
        className="p-3 border-t border-border bg-card shrink-0"
      >
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <Button
            type="button"
            variant={isRecording ? 'destructive' : 'default'}
            size="sm"
            onClick={handleToggleCapture}
            disabled={isProcessing && !isRecording}
            className={cn(
              'h-9 px-3.5 text-xs font-bold gap-1.5 shrink-0 cursor-pointer',
              isRecording && 'animate-pulse',
            )}
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isRecording ? (
              <Square className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Mic className="w-3.5 h-3.5" />
            )}
            <span>
              {isProcessing
                ? t('Memproses...')
                : isRecording
                  ? t('Stop & Dub')
                  : captureSource === 'peers'
                    ? t('Tangkap Call')
                    : t('Bicara')}
            </span>
          </Button>

          <Input
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={t('Atau ketik kalimat untuk langsung diterjemahkan & di-dub...')}
            className="h-9 text-xs bg-background flex-1 min-w-0"
          />

          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={!textInput.trim() || isProcessing}
            className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Terjemah')}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
