import { useState, useRef } from 'react';
import type { CopilotMode, CopilotEntitlementStateDto, CopilotTargetApp, ParsedCvSummary } from '@/shared/api/copilot/copilot-api';
import type { CopilotTurnEntry, CopilotDubSubtitleEntry } from '@/shared/ui/copilot-hud/CopilotFloatingHud';
import type { AudioCaptureSource } from '@/shared/hooks/use-audio-capture-recorder';
import type { ColonyChannel } from '@/core/types';
import { atlasVoicePreference } from '@/shared/utils/atlas/atlas-voice-preference';

export interface UseAtlasCopilotStageStateParams {
  initialPreset: CopilotMode;
  channel?: ColonyChannel | null;
}

export function useAtlasCopilotStageState({
  initialPreset,
  channel,
}: UseAtlasCopilotStageStateParams) {
  const [viewMode, setViewMode] = useState<'launcher' | 'hud'>('launcher');
  const [selectedPreset, setSelectedPreset] = useState<CopilotMode>(initialPreset);
  const [activeTab, setActiveTab] = useState<CopilotMode>(initialPreset);
  const effectiveMode = activeTab;

  const [targetApp, setTargetApp] = useState<CopilotTargetApp>(() =>
    channel && !String(channel.id || '').startsWith('standalone-') ? 'colony_voice' : 'google_meet'
  );
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(
    () => atlasVoicePreference.read() ?? 'kokoro_af_heart'
  );
  const [targetRole, setTargetRole] = useState<string>('');
  const [answerLanguage, setAnswerLanguage] = useState<'id' | 'en'>('id');

  const [entitlementState, setEntitlementState] = useState<CopilotEntitlementStateDto | null>(null);
  const [cvProfile, setCvProfile] = useState<ParsedCvSummary | null>(null);
  const [deviceHash, setDeviceHash] = useState<string>('');
  const [stealthEnabled, setStealthEnabled] = useState<boolean>(false);
  const [hasVirtualMic, setHasVirtualMic] = useState<boolean>(false);
  const [injectToVirtualMic, setInjectToVirtualMic] = useState<boolean>(false);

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

  return {
    viewMode,
    setViewMode,
    selectedPreset,
    setSelectedPreset,
    activeTab,
    setActiveTab,
    effectiveMode,
    targetApp,
    setTargetApp,
    selectedVoiceId,
    setSelectedVoiceId,
    targetRole,
    setTargetRole,
    answerLanguage,
    setAnswerLanguage,
    entitlementState,
    setEntitlementState,
    cvProfile,
    setCvProfile,
    deviceHash,
    setDeviceHash,
    stealthEnabled,
    setStealthEnabled,
    hasVirtualMic,
    setHasVirtualMic,
    injectToVirtualMic,
    setInjectToVirtualMic,
    sessionId,
    setSessionId,
    isTrialSession,
    setIsTrialSession,
    dewMinutes,
    setDewMinutes,
    warmupRemainingSec,
    setWarmupRemainingSec,
    trialRemainingSec,
    setTrialRemainingSec,
    isStarting,
    setIsStarting,
    isProcessing,
    setIsProcessing,
    wsConnected,
    setWsConnected,
    autoVad,
    setAutoVad,
    bypassDubAudio,
    setBypassDubAudio,
    selectedSource,
    setSelectedSource,
    latestQuestion,
    setLatestQuestion,
    historyTurns,
    setHistoryTurns,
    latestSubtitle,
    setLatestSubtitle,
    warmupTurnIndex,
    setWarmupTurnIndex,
    sessionIdRef,
    effectiveModeRef,
    bypassDubRef,
    targetRoleRef,
    answerLangRef,
    selectedVoiceRef,
  };
}
