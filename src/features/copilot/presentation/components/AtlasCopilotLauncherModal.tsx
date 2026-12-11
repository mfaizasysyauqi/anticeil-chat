import React, { useState } from 'react';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { DewTopupDialog } from '@/shared/ui/dew-topup-dialog';
import { cn } from '@/shared/utils';
import type {
  CopilotEntitlementStateDto,
  CopilotMode,
  CopilotTargetApp,
  ParsedCvSummary,
  VoiceProfileDto,
} from '@/features/copilot/data/datasources/copilot-api';
import { AtlasCopilotCvSection } from './atlas-copilot-cv-section';
import { AtlasCopilotLauncherFooter } from './atlas-copilot-launcher-footer';
import { AtlasCopilotLauncherHeader } from './atlas-copilot-launcher-header';
import { AtlasCopilotPresetSelector } from './atlas-copilot-preset-selector';
import { AtlasCopilotVoiceDialog } from './atlas-copilot-voice-dialog';
import { AtlasCopilotVoiceSelector } from './atlas-copilot-voice-selector';
import { resolveVoiceMeta } from '@/features/copilot/domain/usecases/resolve-voice-meta';
import { DEFAULT_FALLBACK_VOICES } from './atlas-copilot-voice-utils';

export interface AtlasCopilotLauncherModalProps {
  state: CopilotEntitlementStateDto | null;
  cvProfile: ParsedCvSummary | null;
  selectedMode: CopilotMode;
  selectedTargetApp: CopilotTargetApp;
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

export function AtlasCopilotLauncherModal({
  state,
  cvProfile,
  selectedMode,
  selectedTargetApp,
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
}: AtlasCopilotLauncherModalProps) {
  const [isTopupOpen, setIsTopupOpen] = useState(false);
  const [isVoiceDialogOpen, setIsVoiceDialogOpen] = useState(false);

  const planTier = state?.wallet?.planTier || 'free';
  const dewMins = state?.dewMinutesRemaining ?? 0;
  const warmupLeft = state?.warmupSecondsRemaining;

  const availableVoices: VoiceProfileDto[] =
    state?.voices && state.voices.length > 0 ? state.voices : DEFAULT_FALLBACK_VOICES;

  const sortedVoices = React.useMemo(() => {
    const tierOrder = { free: 0, pollen: 1, nectar: 2, royal: 3 } as const;
    return [...availableVoices].sort((a, b) => {
      if (a.provider !== b.provider) return a.provider === 'custom_clone' ? 1 : -1;
      return tierOrder[a.requiredTier] - tierOrder[b.requiredTier];
    });
  }, [availableVoices]);

  const selectedVoice =
    sortedVoices.find((v) => v.id === selectedVoiceId) || sortedVoices[0];
  const selectedVoiceMeta = resolveVoiceMeta(selectedVoice);

  return (
    <div className="flex flex-col h-full bg-card text-foreground overflow-hidden">
      <AtlasCopilotLauncherHeader
        state={state}
        planTier={planTier}
        dewMins={dewMins}
        warmupLeft={warmupLeft}
        isCompact={isCompact}
        onOpenTopup={() => setIsTopupOpen(true)}
      />

      <ScrollArea className="flex-1 min-h-0">
        <div className={cn('space-y-4', isCompact ? 'p-3' : 'p-5 max-w-4xl mx-auto')}>
          <AtlasCopilotPresetSelector
            selectedMode={selectedMode}
            planTier={planTier}
            selectedTargetApp={selectedTargetApp}
            isCompact={isCompact}
            onSelectMode={onSelectMode}
            onLaunch={onLaunch}
            onSelectTargetApp={onSelectTargetApp}
          />

          <AtlasCopilotCvSection
            cvProfile={cvProfile}
            targetRole={targetRole}
            onTargetRoleChange={onTargetRoleChange}
            onCvUpdated={onCvUpdated}
          />

          <AtlasCopilotVoiceSelector
            state={state}
            planTier={planTier}
            selectedVoice={selectedVoice}
            selectedVoiceMeta={selectedVoiceMeta}
            isVoiceDialogOpen={isVoiceDialogOpen}
            onOpenVoiceDialog={() => setIsVoiceDialogOpen(true)}
          />
        </div>
      </ScrollArea>

      <AtlasCopilotVoiceDialog
        open={isVoiceDialogOpen}
        onOpenChange={setIsVoiceDialogOpen}
        voices={sortedVoices}
        selectedVoiceId={selectedVoiceId}
        planTier={planTier}
        state={state}
        onSelectVoiceId={onSelectVoiceId}
        onStateUpdated={onStateUpdated}
      />

      <AtlasCopilotLauncherFooter
        selectedMode={selectedMode}
        isStarting={isStarting}
        onLaunch={onLaunch}
      />

      <DewTopupDialog
        open={isTopupOpen}
        onOpenChange={setIsTopupOpen}
        packs={state?.topupPacks}
        onStateUpdated={onStateUpdated}
      />
    </div>
  );
}
