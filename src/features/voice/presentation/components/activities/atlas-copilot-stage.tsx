import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { CallParticipant } from '@/features/voice/domain/entities/index';
import { useTranslation } from '@/core/i18n/index';
import { type AudioCaptureSource } from '@/features/voice/presentation/hooks/use-audio-capture-recorder';
import {
  createSpeechEngineAdapter,
  isTauriRuntime,
  hasWebSpeechRecognition,
} from '@/features/voice/data/datasources/speech-adapter';
import type { CopilotMode } from '@/features/copilot/data/datasources/copilot-api';
import { useAtlasCopilotBootstrap } from '@/features/voice/presentation/components/activities/atlas-copilot/use-atlas-copilot-bootstrap';
import { useAtlasCopilotConnection } from '@/features/voice/presentation/components/activities/atlas-copilot/use-atlas-copilot-connection';
import { useAtlasCopilotRecorder } from '@/features/voice/presentation/components/activities/atlas-copilot/use-atlas-copilot-recorder';
import { useAtlasCopilotStageState } from '@/features/voice/presentation/components/activities/atlas-copilot/use-atlas-copilot-stage-state';
import { useAtlasCopilotDub } from '@/features/voice/presentation/components/activities/atlas-copilot/use-atlas-copilot-dub';
import { useAtlasCopilotWarmup } from '@/features/voice/presentation/components/activities/atlas-copilot/use-atlas-copilot-warmup';
import { useAtlasCopilotStageHandlers } from '@/features/voice/presentation/components/activities/atlas-copilot/use-atlas-copilot-stage-handlers';
import { AtlasCopilotStageView } from '@/features/voice/presentation/components/activities/atlas-copilot/atlas-copilot-stage-view';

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

  const state = useAtlasCopilotStageState({ initialPreset, channel });
  const {
    viewMode,
    effectiveMode,
    targetApp,
    selectedVoiceId,
    targetRole,
    answerLanguage,
    deviceHash,
    cvProfile,
    stealthEnabled,
    autoVad,
    selectedSource,
    warmupTurnIndex,
    sessionId,
    latestQuestion,
    effectiveModeRef,
    bypassDubRef,
    targetRoleRef,
    answerLangRef,
    selectedVoiceRef,
    sessionIdRef,
    setActiveTab,
    setSelectedPreset,
    setDeviceHash,
    setHasVirtualMic,
    setEntitlementState,
    setDewMinutes,
    setWarmupRemainingSec,
    setTrialRemainingSec,
    setCvProfile,
    setTargetRole,
    setLatestSubtitle,
    setWarmupTurnIndex,
    setLatestQuestion,
    setHistoryTurns,
    setIsProcessing,
    setWsConnected,
    setViewMode,
    setBypassDubAudio,
  } = state;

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

  const { handleDubbedAudioOutput } = useAtlasCopilotDub({
    adapterRef,
    bypassDubRef,
    setLatestSubtitle,
  });

  const { runWarmupTurnText } = useAtlasCopilotWarmup({
    t,
    cvProfileHeadline: cvProfile?.headline,
    deviceHash,
    warmupTurnIndex,
    setWarmupTurnIndex,
    setLatestQuestion,
    setHistoryTurns,
    setIsProcessing,
    bypassDubRef,
    adapterRef,
    answerLangRef,
    targetRoleRef,
  });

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

  const {
    handleLaunchMode,
    handleSubmitManualPrompt,
    handleToggleStealth,
  } = useAtlasCopilotStageHandlers({
    t,
    adapterRef,
    effectiveMode,
    targetApp,
    deviceHash,
    cvProfileSummaryText: cvProfile?.summaryText,
    selectedVoiceId,
    answerLanguage,
    targetRole,
    stealthEnabled,
    setSelectedPreset,
    setActiveTab,
    setSessionId: state.setSessionId,
    setIsTrialSession: state.setIsTrialSession,
    setEntitlementState,
    setDewMinutes,
    setWarmupRemainingSec,
    setTrialRemainingSec,
    setStealthEnabled: state.setStealthEnabled,
    setViewMode,
    setIsStarting: state.setIsStarting,
    setIsProcessing,
    setLatestQuestion,
    setHistoryTurns,
    runWarmupTurnText,
    handleDubbedAudioOutput,
  });

  const onOpenLauncher = () => {
    recorder.stopRecording();
    adapterRef.current?.stopRecognition();
    setViewMode('launcher');
  };

  const onToggleBypassDub = () => {
    setBypassDubAudio((v) => !v);
    adapterRef.current?.stopSpeaking();
  };

  return (
    <AtlasCopilotStageView
      isFloating={isFloating}
      onClose={onClose}
      state={state}
      recorder={recorder}
      handleLaunchMode={handleLaunchMode}
      handleToggleRecording={handleToggleRecording}
      handleSubmitManualPrompt={handleSubmitManualPrompt}
      handleToggleStealth={handleToggleStealth}
      runWarmupTurnText={runWarmupTurnText}
      onOpenLauncher={onOpenLauncher}
      onToggleBypassDub={onToggleBypassDub}
    />
  );
}
