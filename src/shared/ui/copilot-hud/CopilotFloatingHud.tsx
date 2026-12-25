import { useState } from 'react';
import { ScrollArea } from '@/shared/ui/scroll-area';
import type { CopilotMode } from '@/shared/api/copilot/copilot-api';
import { CopilotHudAnswersZone } from './copilot-hud-answers-zone';
import { CopilotHudControls } from './copilot-hud-controls';
import { CopilotHudHeader } from './copilot-hud-header';
import { CopilotHudQuestionZone } from './copilot-hud-question-zone';
import type { CopilotFloatingHudProps } from './copilot-hud-types';

export type {
  CopilotDubSubtitleEntry,
  CopilotFloatingHudProps,
  CopilotTurnEntry,
} from './copilot-hud-types';

export function CopilotFloatingHud({
  activeTab,
  effectiveMode,
  targetApp,
  dewMinutesRemaining,
  warmupSecondsRemaining,
  freeTrialRemainingSeconds,
  isTrialSession,
  isTauriDesktop,
  stealthEnabled,
  wsConnected,
  isRecording,
  isProcessing,
  activeSource,
  audioLevel,
  autoVad,
  bypassDubAudio,
  answerLanguage,
  latestQuestion,
  latestSubtitle,
  hasVirtualMicDetected,
  injectToVirtualMic,
  onTabChange,
  onToggleStealth,
  onOpenLauncher,
  onOpenTopup,
  onToggleRecording,
  onChangeSource,
  onToggleAutoVad,
  onToggleBypassDub,
  onToggleInjectToVirtualMic,
  onToggleAnswerLanguage,
  onSubmitManualPrompt,
  onRequestNextWarmup,
  onClose,
  isFloating = false,
}: CopilotFloatingHudProps) {
  const [isCvExpandedManual, setIsCvExpandedManual] = useState<boolean | null>(null);

  const showCvZone =
    isCvExpandedManual !== null
      ? isCvExpandedManual
      : effectiveMode !== 'live_dub';

  const handleTabChange = (tab: CopilotMode) => {
    setIsCvExpandedManual(null);
    onTabChange(tab);
  };

  return (
    <div className="flex flex-col h-full bg-background text-foreground select-text overflow-hidden">
      <CopilotHudHeader
        activeTab={activeTab}
        effectiveMode={effectiveMode}
        wsConnected={wsConnected}
        warmupSecondsRemaining={warmupSecondsRemaining}
        freeTrialRemainingSeconds={freeTrialRemainingSeconds}
        isTrialSession={isTrialSession}
        dewMinutesRemaining={dewMinutesRemaining}
        isTauriDesktop={isTauriDesktop}
        stealthEnabled={stealthEnabled}
        isFloating={isFloating}
        onTabChange={handleTabChange}
        onToggleStealth={onToggleStealth}
        onOpenLauncher={onOpenLauncher}
        onOpenTopup={onOpenTopup}
        onClose={onClose}
      />

      <ScrollArea className="flex-1 min-h-0">
        <div className="mx-auto w-full max-w-3xl space-y-2.5 p-3">
          <CopilotHudQuestionZone
            activeTab={activeTab}
            latestQuestion={latestQuestion}
            isProcessing={isProcessing}
            onRequestNextWarmup={onRequestNextWarmup}
          />
          <CopilotHudAnswersZone
            effectiveMode={effectiveMode}
            latestQuestion={latestQuestion}
            setIsCvExpandedManual={setIsCvExpandedManual}
            showCvZone={showCvZone}
            answerLanguage={answerLanguage}
            onToggleAnswerLanguage={onToggleAnswerLanguage}
          />
        </div>
      </ScrollArea>

      <CopilotHudControls
        effectiveMode={effectiveMode}
        targetApp={targetApp}
        isTauriDesktop={isTauriDesktop}
        activeSource={activeSource}
        audioLevel={audioLevel}
        autoVad={autoVad}
        bypassDubAudio={bypassDubAudio}
        isRecording={isRecording}
        isProcessing={isProcessing}
        latestSubtitle={latestSubtitle}
        hasVirtualMicDetected={hasVirtualMicDetected}
        injectToVirtualMic={injectToVirtualMic}
        onToggleInjectToVirtualMic={onToggleInjectToVirtualMic}
        onToggleRecording={onToggleRecording}
        onChangeSource={onChangeSource}
        onToggleAutoVad={onToggleAutoVad}
        onToggleBypassDub={onToggleBypassDub}
        onSubmitManualPrompt={onSubmitManualPrompt}
      />
    </div>
  );
}
