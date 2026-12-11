import { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/chat/chat-types';
import type { CallParticipant } from '../../types';
import { useTranslation } from '@/core/i18n';
import { type AudioCaptureSource } from '../../hooks/use-audio-capture-recorder';
import {
  createSpeechEngineAdapter,
  isTauriRuntime,
  hasWebSpeechRecognition,
} from '@/features/voice/data/datasources/speech-adapter';
import {
  copilotApi,
  type CopilotEntitlementStateDto,
  type CopilotMode,
  type CopilotTargetApp,
  type ParsedCvSummary,
} from '@/features/copilot/api/copilot-api';
import { AtlasCopilotLauncherModal } from '@/features/copilot/presentation/components/AtlasCopilotLauncherModal';
import {
  CopilotFloatingHud,
  type CopilotTurnEntry,
  type CopilotDubSubtitleEntry,
} from '@/features/copilot/presentation/components/CopilotFloatingHud';
import { useAtlasCopilotBootstrap } from './atlas-copilot/use-atlas-copilot-bootstrap';
import { useAtlasCopilotConnection } from './atlas-copilot/use-atlas-copilot-connection';
import { useAtlasCopilotRecorder } from './atlas-copilot/use-atlas-copilot-recorder';

export interface AtlasCopilotStageProps {
  channel?: ColonyChannel | null;
  participants?: CallParticipant[];
  initialPreset?: CopilotMode;
  isFloating?: boolean;
  onClose?: () => void;
}

export function AtlasCopilotStage({
  channel,
  participants = [],
  initialPreset = 'interview',
  isFloating = false,
  onClose,
}: AtlasCopilotStageProps) {
  const { t } = useTranslation();
  const adapterRef = useRef<ReturnType<typeof createSpeechEngineAdapter> | null>(null);
  if (!adapterRef.current) {
    adapterRef.current = createSpeechEngineAdapter();
  }

  const [viewMode, setViewMode] = useState<'launcher' | 'hud'>('launcher');
  const [selectedPreset, setSelectedPreset] = useState<CopilotMode>(initialPreset);
  const [activeTab, setActiveTab] = useState<CopilotMode>(initialPreset);
  const effectiveMode = activeTab;

  const [targetApp, setTargetApp] = useState<CopilotTargetApp>(() =>
    channel && !String(channel.id || '').startsWith('standalone-') ? 'colony_voice' : 'google_meet'
  );
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('kokoro_af_heart');
  const [targetRole, setTargetRole] = useState<string>('');
  const [answerLanguage, setAnswerLanguage] = useState<'id' | 'en'>('id');

  const [entitlementState, setEntitlementState] = useState<CopilotEntitlementStateDto | null>(null);
  const [cvProfile, setCvProfile] = useState<ParsedCvSummary | null>(null);
  const [deviceHash, setDeviceHash] = useState<string>('');
  const [stealthEnabled, setStealthEnabled] = useState<boolean>(false);
  const [hasVirtualMic, setHasVirtualMic] = useState<boolean>(false);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isTrialSession, setIsTrialSession] = useState<boolean>(false);
  const [dewMinutes, setDewMinutes] = useState<number>(0);
  const [warmupRemainingSec, setWarmupRemainingSec] = useState<number | null>(900);
  const [trialRemainingSec, setTrialRemainingSec] = useState<number>(240);

  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [autoVad, setAutoVad] = useState<boolean>(true);
  const [bypassDubAudio, setBypassDubAudio] = useState<boolean>(false);
  const [selectedSource, setSelectedSource] = useState<AudioCaptureSource>('mic');

  const [latestQuestion, setLatestQuestion] = useState<CopilotTurnEntry | null>(null);
  const [historyTurns, setHistoryTurns] = useState<CopilotTurnEntry[]>([]);
  const [latestSubtitle, setLatestSubtitle] = useState<CopilotDubSubtitleEntry | null>(null);
  const [warmupTurnIndex, setWarmupTurnIndex] = useState<number>(0);

  const sessionIdRef = useRef<string | null>(null);
  sessionIdRef.current = sessionId;
  const effectiveModeRef = useRef<CopilotMode>(effectiveMode);
  effectiveModeRef.current = effectiveMode;
  const bypassDubRef = useRef<boolean>(bypassDubAudio);
  bypassDubRef.current = bypassDubAudio;
  const targetRoleRef = useRef<string>(targetRole);
  targetRoleRef.current = targetRole;
  const answerLangRef = useRef<'id' | 'en'>(answerLanguage);
  answerLangRef.current = answerLanguage;
  const selectedVoiceRef = useRef<string>(selectedVoiceId);
  selectedVoiceRef.current = selectedVoiceId;

  useAtlasCopilotBootstrap({
    adapterRef,
    targetRoleRef,
    sessionIdRef,
    setDeviceHash,
    setHasVirtualMic,
    setEntitlementState,
    setDewMinutes,
    setWarmupRemainingSec,
    setTrialRemainingSec,
    setCvProfile,
    setTargetRole,
  });

  useEffect(() => {
    setSelectedPreset(initialPreset);
    setActiveTab(initialPreset);
  }, [initialPreset]);

  const handleDubbedAudioOutput = useCallback(
    async (payload: {
      subtitle: string;
      audioBase64: string | null;
      audioMimeType: string | null;
      ttsProvider: string;
      fallbackToBrowser: boolean;
    }) => {
      setLatestSubtitle({
        id: `sub_${Date.now()}`,
        sourceText: '',
        translatedText: payload.subtitle,
        ttsProvider: payload.ttsProvider,
        createdAt: new Date().toISOString(),
      });

      if (bypassDubRef.current || !payload.subtitle) return;
      const adapter = adapterRef.current!;
      if (isTauriRuntime() && payload.audioBase64) {
        const routed = await adapter.routeTtsToVirtualMic({
          audioBase64: payload.audioBase64,
          text: payload.subtitle,
        });
        if (routed) return;
      }
      if (payload.audioBase64) {
        await adapter.playAudioBase64(payload.audioBase64, payload.audioMimeType || 'audio/mpeg');
      } else {
        await adapter.speakText(payload.subtitle, 'en-US');
      }
    },
    []
  );

  const runWarmupTurnText = useCallback(
    async (candidateResponse?: string) => {
      setIsProcessing(true);
      try {
        const res = await copilotApi.warmupTurn({
          candidateResponse,
          targetRole: targetRoleRef.current || cvProfile?.headline,
          language: answerLangRef.current,
          turnIndex: warmupTurnIndex,
          deviceHash,
        });
        setWarmupTurnIndex((i) => i + 1);
        const turn: CopilotTurnEntry = {
          id: `wu_${Date.now()}`,
          originalQuestion: res.nextQuestion,
          translatedQuestionId: res.translatedQuestionId,
          bullets: [],
          warmupFeedback: res.feedback,
          latencyMs: res.latencyMs,
          createdAt: new Date().toISOString(),
        };
        setLatestQuestion(turn);
        setHistoryTurns((prev) => [turn, ...prev].slice(0, 15));
        if (!bypassDubRef.current && res.nextQuestion) {
          void adapterRef.current?.speakText(res.nextQuestion, answerLangRef.current === 'id' ? 'id-ID' : 'en-US');
        }
      } catch (err: any) {
        toast.error(err?.message || t('Gagal menghasilkan pertanyaan Warm-up.'));
      } finally {
        setIsProcessing(false);
      }
    },
    [cvProfile?.headline, deviceHash, t, warmupTurnIndex]
  );

  const recorder = useAtlasCopilotRecorder({
    participants,
    autoVad,
    adapterRef,
    effectiveModeRef,
    selectedVoiceRef,
    answerLangRef,
    targetRoleRef,
    bypassDubRef,
    runWarmupTurnText,
    setLatestSubtitle,
    setLatestQuestion,
    setHistoryTurns,
    setIsProcessing,
  });

  useAtlasCopilotConnection({
    viewMode,
    sessionId,
    effectiveMode,
    effectiveModeRef,
    targetApp,
    answerLanguage,
    selectedVoiceId,
    targetRole,
    deviceHash,
    latestQuestion,
    adapterRef,
    runWarmupTurnText,
    stopRecording: recorder.stopRecording,
    handleDubbedAudioOutput,
    setWsConnected,
    setDewMinutes,
    setWarmupRemainingSec,
    setTrialRemainingSec,
    setViewMode,
    setLatestQuestion,
    setHistoryTurns,
    setIsProcessing,
    setLatestSubtitle,
  });

  useEffect(() => {
    const adapter = adapterRef.current;
    if (viewMode === 'hud' && sessionId && adapter?.isConnected) {
      adapter.sendSessionInit({
        sessionId,
        mode: effectiveMode,
        targetApp,
        answerLanguage,
        voiceId: selectedVoiceId,
        targetRole,
        deviceHash,
      });
    }
  }, [effectiveMode, targetApp, answerLanguage, selectedVoiceId, targetRole, deviceHash, sessionId, viewMode]);

  const handleLaunchMode = async (mode: CopilotMode) => {
    setIsStarting(true);
    try {
      setSelectedPreset(mode);
      setActiveTab(mode);

      const started = await copilotApi.startSession({
        mode,
        targetApp,
        deviceHash,
        cvContextSummary: cvProfile?.summaryText,
      });
      setSessionId(started.session.id);
      setIsTrialSession(started.isTrial);
      if (started.state) {
        setEntitlementState(started.state);
        setDewMinutes(started.state.dewMinutesRemaining);
        setWarmupRemainingSec(started.state.warmupSecondsRemaining);
        setTrialRemainingSec(started.state.freeTrialRemainingSeconds);
      }
      if (isTauriRuntime() && targetApp !== 'colony_voice') {
        const stealthOk = await adapterRef.current!.setStealthMode(true);
        setStealthEnabled(stealthOk);
      }
      setViewMode('hud');
    } catch (err: any) {
      toast.error(err?.message || t('Tidak dapat memulai sesi Atlas Copilot.'));
    } finally {
      setIsStarting(false);
    }
  };

  const handleToggleRecording = async (sourceOverride?: AudioCaptureSource) => {
    const adapter = adapterRef.current!;
    if (recorder.isRecording) {
      recorder.stopRecording();
      adapter.stopRecognition();
      return;
    }

    if (effectiveMode === 'warm_up' && hasWebSpeechRecognition()) {
      const startedRec = adapter.startRecognition({
        lang: answerLanguage === 'id' ? 'id-ID' : 'en-US',
        onTranscript: (text, isFinal) => {
          if (isFinal && text.trim().length > 2) {
            void runWarmupTurnText(text.trim());
          }
        },
      });
      if (startedRec) {
        toast.success(t('Web Speech Warm-up aktif — silakan bicara jawaban Anda!'));
      }
    }

    const chosenSource =
      sourceOverride ||
      (effectiveMode === 'live_dub'
        ? 'mic'
        : targetApp === 'colony_voice' && participants.length > 0
        ? 'peers'
        : selectedSource);

    if (chosenSource === 'tab' && isTauriRuntime()) {
      await adapter.startSystemLoopback();
    }

    await recorder.startRecording(chosenSource);
  };

  const handleSubmitManualPrompt = async (role: 'interviewer' | 'applicant', text: string) => {
    const adapter = adapterRef.current!;
    if (effectiveMode === 'warm_up') {
      await runWarmupTurnText(text);
      return;
    }

    setIsProcessing(true);
    try {
      if (adapter.isConnected) {
        if (role === 'applicant') {
          adapter.sendApplicantAudio({
            textOverride: text,
            mode: effectiveMode,
            sourceLang: 'id',
            targetLang: 'en',
            voiceId: selectedVoiceId,
            dubEnabled: true,
          });
        } else {
          adapter.sendInterviewerAudio({
            textOverride: text,
            mode: effectiveMode,
            answerLanguage,
            targetRole,
          });
        }
        return;
      }

      if (role === 'applicant') {
        const res = await copilotApi.turnApplicant({
          text,
          sourceLang: 'id',
          targetLang: 'en',
          voiceId: selectedVoiceId,
          dubEnabled: true,
        });
        await handleDubbedAudioOutput({
          subtitle: res.translatedText,
          audioBase64: res.audioBase64 || null,
          audioMimeType: res.audioMimeType || null,
          ttsProvider: res.ttsProvider || 'browser_fallback',
          fallbackToBrowser: Boolean(res.fallbackToBrowser),
        });
      } else {
        const res = await copilotApi.turnInterviewer({
          text,
          mode: effectiveMode,
          answerLanguage,
          targetRole,
        });
        const turn: CopilotTurnEntry = {
          id: `turn_${Date.now()}`,
          originalQuestion: res.originalQuestion,
          translatedQuestionId: res.translatedQuestionId,
          bullets: res.bullets,
          latencyMs: res.latencyMs,
          createdAt: new Date().toISOString(),
        };
        setLatestQuestion(turn);
        setHistoryTurns((prev) => [turn, ...prev].slice(0, 15));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses teks Copilot.'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleStealth = async () => {
    if (isTauriRuntime()) {
      const next = !stealthEnabled;
      const applied = await adapterRef.current!.setStealthMode(next);
      setStealthEnabled(next ? applied : false);
      toast.success(
        next
          ? t('Screen-Share Stealth AKTIF (tersembunyi dari capture OS)')
          : t('Screen-Share Stealth dimatikan')
      );
    } else {
      setStealthEnabled((v) => !v);
      toast.info(t('Di browser, bagikan Window/Tab spesifik bukan Entire Screen agar HUD tetap privat.'));
    }
  };

  if (viewMode === 'launcher') {
    return (
      <AtlasCopilotLauncherModal
        state={entitlementState}
        cvProfile={cvProfile}
        selectedMode={selectedPreset}
        selectedTargetApp={targetApp}
        selectedVoiceId={selectedVoiceId}
        targetRole={targetRole}
        isStarting={isStarting}
        isCompact={isFloating}
        onSelectMode={setSelectedPreset}
        onSelectTargetApp={setTargetApp}
        onSelectVoiceId={setSelectedVoiceId}
        onTargetRoleChange={setTargetRole}
        onCvUpdated={(cv) => setCvProfile(cv)}
        onStateUpdated={(st) => {
          setEntitlementState(st);
          setDewMinutes(st.dewMinutesRemaining);
          setWarmupRemainingSec(st.warmupSecondsRemaining);
          setTrialRemainingSec(st.freeTrialRemainingSeconds);
        }}
        onLaunch={handleLaunchMode}
      />
    );
  }

  return (
    <CopilotFloatingHud
      activeTab={activeTab}
      effectiveMode={effectiveMode}
      targetApp={targetApp}
      planTier={entitlementState?.wallet?.planTier || 'free'}
      dewMinutesRemaining={dewMinutes}
      warmupSecondsRemaining={warmupRemainingSec}
      freeTrialRemainingSeconds={trialRemainingSec}
      isTrialSession={isTrialSession}
      isTauriDesktop={isTauriRuntime()}
      stealthEnabled={stealthEnabled}
      wsConnected={wsConnected}
      isRecording={recorder.isRecording}
      isProcessing={isProcessing}
      activeSource={recorder.isRecording ? recorder.activeSource : selectedSource}
      audioLevel={recorder.audioLevel}
      autoVad={autoVad}
      bypassDubAudio={bypassDubAudio}
      answerLanguage={answerLanguage}
      latestQuestion={latestQuestion}
      historyTurns={historyTurns}
      latestSubtitle={latestSubtitle}
      hasVirtualMicDetected={hasVirtualMic}
      onTabChange={(tab) => setActiveTab(tab)}
      onToggleStealth={() => void handleToggleStealth()}
      onOpenLauncher={() => {
        recorder.stopRecording();
        adapterRef.current?.stopRecognition();
        setViewMode('launcher');
      }}
      onToggleRecording={(src) => void handleToggleRecording(src)}
      onChangeSource={(src) => {
        setSelectedSource(src);
        if (recorder.isRecording) {
          void recorder.startRecording(src);
        }
      }}
      onToggleAutoVad={() => setAutoVad((v) => !v)}
      onToggleBypassDub={() => {
        setBypassDubAudio((v) => !v);
        adapterRef.current?.stopSpeaking();
      }}
      onToggleAnswerLanguage={() => setAnswerLanguage((l) => (l === 'id' ? 'en' : 'id'))}
      onSubmitManualPrompt={(role, txt) => void handleSubmitManualPrompt(role, txt)}
      onRequestNextWarmup={() => void runWarmupTurnText()}
      onClose={onClose}
      isFloating={isFloating}
    />
  );
}
