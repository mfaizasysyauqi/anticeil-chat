import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/core/types';
import type { CallParticipant } from '@/shared/contracts/voice/index';
import { useTranslation } from '@/core/i18n/index';
import { type AudioCaptureSource } from '@/shared/hooks/use-audio-capture-recorder';
import {
  createSpeechEngineAdapter,
  isTauriRuntime,
  hasWebSpeechRecognition,
} from '@/shared/api/voice/speech-adapter';
import type { CopilotMode } from '@/shared/api/copilot/copilot-api';
import { useAtlasCopilotBootstrap } from '@/shared/ui/voice-activities/atlas-copilot/use-atlas-copilot-bootstrap';
import { useAtlasCopilotConnection } from '@/shared/ui/voice-activities/atlas-copilot/use-atlas-copilot-connection';
import { useAtlasCopilotRecorder } from '@/shared/ui/voice-activities/atlas-copilot/use-atlas-copilot-recorder';
import { useAtlasCopilotStageState } from '@/shared/ui/voice-activities/atlas-copilot/use-atlas-copilot-stage-state';
import { useAtlasCopilotDub } from '@/shared/ui/voice-activities/atlas-copilot/use-atlas-copilot-dub';
import { useAtlasCopilotWarmup } from '@/shared/ui/voice-activities/atlas-copilot/use-atlas-copilot-warmup';
import { useAtlasCopilotStageHandlers } from '@/shared/ui/voice-activities/atlas-copilot/use-atlas-copilot-stage-handlers';
import { AtlasCopilotStageView } from '@/shared/ui/voice-activities/atlas-copilot/atlas-copilot-stage-view';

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
    injectToVirtualMic,
    hasVirtualMic,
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
    setInjectToVirtualMic,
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

  const injectToVirtualMicRef = useRef(injectToVirtualMic);
  injectToVirtualMicRef.current = injectToVirtualMic;

  const { handleDubbedAudioOutput, beginRoomInjection, endRoomInjection } = useAtlasCopilotDub({
    adapterRef,
    bypassDubRef,
    injectToVirtualMicRef,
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

    if (effectiveMode === 'warm_up') {
      if (!hasWebSpeechRecognition()) {
        toast.error(
          t('Browser ini tidak mendukung fitur Warm-up. Coba ganti ke Chrome atau Edge terbaru.'),
        );
        return;
      }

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

  const onToggleInjectToVirtualMic = async () => {
    const adapter = adapterRef.current!;
    if (injectToVirtualMic) {
      await endRoomInjection();
      await adapter.stopVirtualMic();
      await adapter.setPhysicalMicMuted(false);
      setInjectToVirtualMic(false);
      toast.info(t('Injeksi dub dimatikan - mikrofon normal aktif kembali.'));
      return;
    }
    if (targetApp === 'colony_voice') {
      const started = await beginRoomInjection();
      if (!started) {
        toast.error(t('Tidak bisa mengirim dub ke room - pastikan kamu sedang di panggilan Colony.'));
        return;
      }
      setInjectToVirtualMic(true);
      toast.success(t('Kirim Dub aktif: peserta lain mendengar suara terjemahanmu.'));
      return;
    }
    const muted = await adapter.setPhysicalMicMuted(true);
    setInjectToVirtualMic(true);
    toast.success(
      muted
        ? t('Virtual Mic aktif: suara dub masuk ke Meet/Zoom/Teams dan mic fisik dibisukan otomatis.')
        : t('Virtual Mic aktif: pilih CABLE Output sebagai mic di Meet/Zoom/Teams.')
    );
  };

  useEffect(() => {
    return () => {
      void endRoomInjection();
    };
  }, [endRoomInjection]);

  useAutoEnableVirtualMic({
    enabled: isTauriRuntime() && hasVirtualMic && targetApp !== 'colony_voice',
    active: viewMode === 'hud' && (effectiveMode === 'live_dub' || effectiveMode === 'full_assist'),
    injectToVirtualMic,
    onEnable: () => void onToggleInjectToVirtualMic(),
  });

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
      injectToVirtualMic={injectToVirtualMic}
      onToggleInjectToVirtualMic={() => void onToggleInjectToVirtualMic()}
    />
  );
}

function useAutoEnableVirtualMic({
  enabled,
  active,
  injectToVirtualMic,
  onEnable,
}: {
  enabled: boolean;
  active: boolean;
  injectToVirtualMic: boolean;
  onEnable: () => void;
}) {
  const armedRef = useRef(false);
  useEffect(() => {
    if (armedRef.current || !enabled || !active || injectToVirtualMic) return;
    armedRef.current = true;
    onEnable();
  }, [enabled, active, injectToVirtualMic, onEnable]);
}
