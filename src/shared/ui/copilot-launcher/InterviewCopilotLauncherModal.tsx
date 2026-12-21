import React, { useState } from 'react';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { DewTopupDialog } from '@/shared/ui/dew-topup-dialog';
import type {
  CopilotEntitlementStateDto,
  CopilotMode,
  CopilotTargetApp,
  ParsedCvSummary,
  VoiceProfileDto,
} from '@/shared/api/copilot/copilot-api';
import { InterviewCopilotCvSection } from './interview-copilot-cv-section';
import { InterviewCopilotLauncherFooter } from './interview-copilot-launcher-footer';
import { InterviewCopilotPresetSelector } from './interview-copilot-preset-selector';
import { InterviewCopilotVoiceDialog } from './interview-copilot-voice-dialog';
import { InterviewCopilotVoiceSelector } from './interview-copilot-voice-selector';
import { resolveVoiceMeta } from '@/shared/contracts/copilot/resolve-voice-meta';
import { DEFAULT_FALLBACK_VOICES } from './interview-copilot-voice-utils';

export interface InterviewCopilotLauncherModalProps {
  state: CopilotEntitlementStateDto | null;
  cvProfile: ParsedCvSummary | null;
  selectedMode: CopilotMode;
  lockedMode?: CopilotMode;
  selectedTargetApp: CopilotTargetApp;
  isDesktopAvailable?: boolean;
  selectedVoiceId: string;
  targetRole: string;
  isStarting: boolean;
  isCompact?: boolean;
  hasActiveCall?: boolean;
  onSelectMode: (mode: CopilotMode) => void;
  onSelectTargetApp: (app: CopilotTargetApp) => void;
  onSelectVoiceId: (voiceId: string) => void;
  onTargetRoleChange: (role: string) => void;
  onCvUpdated: (cv: ParsedCvSummary | null) => void;
  onStateUpdated: (next: CopilotEntitlementStateDto) => void;
  onLaunch: (mode: CopilotMode) => void;
}

export function InterviewCopilotLauncherModal({
  state,
  cvProfile,
  selectedMode,
  lockedMode,
  selectedTargetApp,
  isDesktopAvailable = false,
  selectedVoiceId,
  targetRole,
  isStarting,
  isCompact = false,
  onSelectMode,
  onSelectTargetApp,
  onSelectVoiceId,
  onTargetRoleChange,
  onCvUpdated,
  onStateUpdated,
  onLaunch,
}: InterviewCopilotLauncherModalProps) {
  const [isTopupOpen, setIsTopupOpen] = useState(false);
  const [isVoiceDialogOpen, setIsVoiceDialogOpen] = useState(false);

  const planTier = state?.wallet?.planTier || 'free';
  const dewMins = state?.dewMinutesRemaining ?? 0;
  const warmupLeft = state?.warmupSecondsRemaining;

  const availableVoices: VoiceProfileDto[] =
    state?.voices && state.voices.length > 0 ? state.voices : DEFAULT_FALLBACK_VOICES;

  const sortedVoices = React.useMemo(() => {
    const tierOrder = { free: 0, pollen: 1, nectar: 2, royal: 3 } as const;
    return [...availableVoices].sort(
      (a, b) => tierOrder[a.requiredTier] - tierOrder[b.requiredTier],
    );
  }, [availableVoices]);

  const selectedVoice =
    sortedVoices.find((v) => v.id === selectedVoiceId) || sortedVoices[0];
  const selectedVoiceMeta = resolveVoiceMeta(selectedVoice);

  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-hidden">
      <ScrollArea className="flex-1 min-h-0">
        <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
          <InterviewCopilotPresetSelector
            selectedMode={selectedMode}
            lockedMode={lockedMode}
            planTier={planTier}
            selectedTargetApp={selectedTargetApp}
            isDesktopAvailable={isDesktopAvailable}
            warmupLeft={warmupLeft}
            dewMins={dewMins}
            isCompact={isCompact}
            onSelectMode={onSelectMode}
            onLaunch={onLaunch}
            onSelectTargetApp={onSelectTargetApp}
            onOpenTopup={() => setIsTopupOpen(true)}
          />

          {lockedMode !== 'live_dub' && (
            <InterviewCopilotCvSection
              cvProfile={cvProfile}
              targetRole={targetRole}
              onTargetRoleChange={onTargetRoleChange}
              onCvUpdated={onCvUpdated}
            />
          )}

          <InterviewCopilotVoiceSelector
            selectedVoice={selectedVoice}
            selectedVoiceMeta={selectedVoiceMeta}
            isVoiceDialogOpen={isVoiceDialogOpen}
            onOpenVoiceDialog={() => setIsVoiceDialogOpen(true)}
          />
        </div>
      </ScrollArea>

      <InterviewCopilotVoiceDialog
        open={isVoiceDialogOpen}
        onOpenChange={setIsVoiceDialogOpen}
        voices={sortedVoices}
        selectedVoiceId={selectedVoiceId}
        onSelectVoiceId={onSelectVoiceId}
      />

      <InterviewCopilotLauncherFooter
        selectedMode={selectedMode}
        lockedMode={lockedMode}
        isStarting={isStarting}
        onLaunch={onLaunch}
      />

      <DewTopupDialog
        open={isTopupOpen}
        onOpenChange={setIsTopupOpen}
        packs={state?.topupPacks}
        honeyDewOnly
        onStateUpdated={onStateUpdated}
      />
    </div>
  );
}
