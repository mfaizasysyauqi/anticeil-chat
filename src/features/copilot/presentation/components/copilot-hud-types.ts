import type { AudioCaptureSource } from '@/features/voice/presentation/hooks/use-audio-capture-recorder';
import type { CopilotMode, CopilotTargetApp } from '@/features/copilot/data/datasources/copilot-api';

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
  onTabChange: (tab: CopilotMode) => void;
  onToggleStealth: () => void;
  onOpenLauncher: () => void;
  onOpenTopup?: () => void;
  onToggleRecording: (source?: AudioCaptureSource) => void;
  onChangeSource: (src: AudioCaptureSource) => void;
  onToggleAutoVad: () => void;
  onToggleBypassDub: () => void;
  onToggleAnswerLanguage: () => void;
  onSubmitManualPrompt: (role: 'interviewer' | 'applicant', text: string) => void;
  onRequestNextWarmup?: () => void;
  onClose?: () => void;
  isFloating?: boolean;
}
