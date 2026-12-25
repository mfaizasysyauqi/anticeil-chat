import type { AudioCaptureSource } from '@/shared/contracts/voice/audio-capture';
import type { CopilotMode, CopilotTargetApp } from '@/shared/api/copilot/copilot-api';

export interface CopilotTurnEntry {
  id: string;
  originalQuestion: string;
  translatedQuestionId: string;
  bullets: string[];
  warmupFeedback?: string;
  latencyMs?: number;
  createdAt: string;
}

export interface CopilotDubSubtitleEntry {
  id: string;
  sourceText: string;
  translatedText: string;
  ttsProvider?: string;
  createdAt: string;
}

export interface CopilotFloatingHudProps {
  activeTab: CopilotMode;
  effectiveMode: CopilotMode;
  targetApp: CopilotTargetApp;
  planTier: string;
  dewMinutesRemaining: number;
  warmupSecondsRemaining: number | null;
  freeTrialRemainingSeconds: number;
  isTrialSession: boolean;
  isTauriDesktop: boolean;
  stealthEnabled: boolean;
  wsConnected: boolean;
  isRecording: boolean;
  isProcessing: boolean;
  activeSource: AudioCaptureSource;
  audioLevel: number;
  autoVad: boolean;
  bypassDubAudio: boolean;
  answerLanguage: 'id' | 'en';
  latestQuestion: CopilotTurnEntry | null;
  historyTurns: CopilotTurnEntry[];
  latestSubtitle: CopilotDubSubtitleEntry | null;
  hasVirtualMicDetected?: boolean;
  injectToVirtualMic?: boolean;
  onTabChange: (tab: CopilotMode) => void;
  onToggleStealth: () => void;
  onOpenLauncher: () => void;
  onOpenTopup?: () => void;
  onToggleRecording: (source?: AudioCaptureSource) => void;
  onChangeSource: (src: AudioCaptureSource) => void;
  onToggleAutoVad: () => void;
  onToggleBypassDub: () => void;
  onToggleInjectToVirtualMic?: () => void;
  onToggleAnswerLanguage: () => void;
  onSubmitManualPrompt: (role: 'interviewer' | 'applicant', text: string) => void;
  onRequestNextWarmup?: () => void;
  onClose?: () => void;
  isFloating?: boolean;
}

export const TARGET_APP_LABELS: Record<CopilotTargetApp, string> = {
  colony_voice: 'Anticeil',
  google_meet: 'Google Meet',
  zoom: 'Zoom',
  microsoft_teams: 'MS Teams',
  discord: 'Discord',
};
