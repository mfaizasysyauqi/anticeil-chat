import { AtlasCopilotLauncherModal } from '@/shared/ui/copilot-launcher/AtlasCopilotLauncherModal';
import { CopilotFloatingHud } from '@/shared/ui/copilot-hud/CopilotFloatingHud';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter';
import type { CopilotMode } from '@/shared/api/copilot/copilot-api';
import type { AudioCaptureSource } from '@/shared/hooks/use-audio-capture-recorder';
import type { useAtlasCopilotStageState } from '@/shared/ui/voice-activities/atlas-copilot/use-atlas-copilot-stage-state';
import type { useAtlasCopilotRecorder } from '@/shared/ui/voice-activities/atlas-copilot/use-atlas-copilot-recorder';
import { atlasVoicePreference } from '@/shared/utils/atlas/atlas-voice-preference';

export interface AtlasCopilotStageViewProps {
  isFloating: boolean;
  onClose?: () => void;
  state: ReturnType<typeof useAtlasCopilotStageState>;
  recorder: ReturnType<typeof useAtlasCopilotRecorder>;
  handleLaunchMode: (mode: CopilotMode) => Promise<void>;
  handleToggleRecording: (sourceOverride?: AudioCaptureSource) => Promise<void>;
  handleSubmitManualPrompt: (role: 'interviewer' | 'applicant', text: string) => Promise<void>;
  handleToggleStealth: () => Promise<void>;
  runWarmupTurnText: (candidateResponse?: string) => Promise<void>;
  onOpenLauncher: () => void;
  onToggleBypassDub: () => void;
  injectToVirtualMic: boolean;
  onToggleInjectToVirtualMic: () => void;
}

export function AtlasCopilotStageView({
  isFloating,
  onClose,
  state,
  recorder,
  handleLaunchMode,
  handleToggleRecording,
  handleSubmitManualPrompt,
  handleToggleStealth,
  runWarmupTurnText,
  onOpenLauncher,
  onToggleBypassDub,
  injectToVirtualMic,
  onToggleInjectToVirtualMic,
}: AtlasCopilotStageViewProps) {
  const {
    viewMode,
    entitlementState,
    cvProfile,
    selectedPreset,
    targetApp,
    selectedVoiceId,
    targetRole,
    isStarting,
    isTrialSession,
    dewMinutes,
    warmupRemainingSec,
    trialRemainingSec,
    stealthEnabled,
    wsConnected,
    isProcessing,
    selectedSource,
    autoVad,
    bypassDubAudio,
    answerLanguage,
    latestQuestion,
    historyTurns,
    latestSubtitle,
    hasVirtualMic,
    activeTab,
    effectiveMode,
    setSelectedPreset,
    setTargetApp,
    setSelectedVoiceId,
    setTargetRole,
    setCvProfile,
    setEntitlementState,
    setDewMinutes,
    setWarmupRemainingSec,
    setTrialRemainingSec,
    setActiveTab,
    setAutoVad,
    setAnswerLanguage,
    setSelectedSource,
  } = state;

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
        onSelectVoiceId={(voiceId) => {
          setSelectedVoiceId(voiceId);
          atlasVoicePreference.write(voiceId);
        }}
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
      onOpenLauncher={onOpenLauncher}
      onToggleRecording={(src) => void handleToggleRecording(src)}
      onChangeSource={(src) => {
        setSelectedSource(src);
        if (recorder.isRecording) {
          void recorder.startRecording(src);
        }
      }}
      onToggleAutoVad={() => setAutoVad((v) => !v)}
      onToggleBypassDub={onToggleBypassDub}
      injectToVirtualMic={injectToVirtualMic}
      onToggleInjectToVirtualMic={onToggleInjectToVirtualMic}
      onToggleAnswerLanguage={() => setAnswerLanguage((l) => (l === 'id' ? 'en' : 'id'))}
      onSubmitManualPrompt={(role, txt) => void handleSubmitManualPrompt(role, txt)}
      onRequestNextWarmup={() => void runWarmupTurnText()}
      onClose={onClose}
      isFloating={isFloating}
    />
  );
}
