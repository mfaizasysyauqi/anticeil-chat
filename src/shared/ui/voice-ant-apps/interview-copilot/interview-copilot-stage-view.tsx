import { InterviewCopilotLauncherModal } from '@/shared/ui/copilot-launcher/InterviewCopilotLauncherModal';
import { CopilotFloatingHud } from '@/shared/ui/copilot-hud/CopilotFloatingHud';
import { LiveDubHud } from '@/shared/ui/copilot-hud/live-dub-hud';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter';
import type { CopilotMode } from '@/shared/api/copilot/copilot-api';
import type { AudioCaptureSource } from '@/shared/hooks/use-audio-capture-recorder';
import type { useInterviewCopilotStageState } from '@/shared/ui/voice-ant-apps/interview-copilot/use-interview-copilot-stage-state';
import type { useInterviewCopilotRecorder } from '@/shared/ui/voice-ant-apps/interview-copilot/use-interview-copilot-recorder';
import { atlasVoicePreference } from '@/shared/utils/atlas/atlas-voice-preference';

export interface InterviewCopilotStageViewProps {
  isFloating: boolean;
  lockedMode?: CopilotMode;
  onClose?: () => void;
  state: ReturnType<typeof useInterviewCopilotStageState>;
  recorder: ReturnType<typeof useInterviewCopilotRecorder>;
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

export function InterviewCopilotStageView({
  isFloating,
  lockedMode,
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
}: InterviewCopilotStageViewProps) {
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
      <InterviewCopilotLauncherModal
        state={entitlementState}
        cvProfile={cvProfile}
        selectedMode={selectedPreset}
        lockedMode={lockedMode}
        isDesktopAvailable={isTauriRuntime()}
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

  if (lockedMode === 'live_dub') {
    return (
      <LiveDubHud
        targetApp={targetApp}
        dewMinutesRemaining={dewMinutes}
        isTauriDesktop={isTauriRuntime()}
        wsConnected={wsConnected}
        isRecording={recorder.isRecording}
        isProcessing={isProcessing}
        activeSource={recorder.isRecording ? recorder.activeSource : selectedSource}
        audioLevel={recorder.audioLevel}
        autoVad={autoVad}
        bypassDubAudio={bypassDubAudio}
        latestSubtitle={latestSubtitle}
        hasVirtualMicDetected={hasVirtualMic}
        injectToVirtualMic={injectToVirtualMic}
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
        onToggleInjectToVirtualMic={onToggleInjectToVirtualMic}
        onSubmitManualPrompt={(role, txt) => void handleSubmitManualPrompt(role, txt)}
        onClose={onClose}
        isFloating={isFloating}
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
