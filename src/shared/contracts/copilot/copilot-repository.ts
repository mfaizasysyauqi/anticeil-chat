import type {
  CopilotEntitlementStateDto,
  CopilotMode,
  CopilotSessionDto,
  CopilotTargetApp,
  ParsedCvSummary,
} from './index';

export interface ParseCvInput {
  fileName?: string;
  mimeType?: string;
  fileBase64?: string;
  rawText?: string;
  roleHint?: string;
}

export interface UpdateCvInput extends Partial<ParsedCvSummary> {
  clear?: boolean;
  rawText?: string;
}

export interface StartCopilotSessionInput {
  mode: CopilotMode;
  targetApp: CopilotTargetApp;
  deviceHash?: string;
  cvContextSummary?: string;
}

export interface CopilotSessionStartResult {
  ok: boolean;
  session: CopilotSessionDto;
  isTrial: boolean;
  remainingSeconds: number | null;
  state: CopilotEntitlementStateDto;
}

export interface CopilotHeartbeatInput {
  deltaSeconds: number;
  mode?: CopilotMode;
  deviceHash?: string;
}

export interface CopilotHeartbeatResult {
  ok: boolean;
  exhausted: boolean;
  code?: string;
  dewMinutesRemaining: number;
  warmupSecondsRemaining: number | null;
  freeTrialRemainingSeconds: number;
}

export interface WarmupTurnInput {
  candidateResponse?: string;
  targetRole?: string;
  language?: 'id' | 'en';
  turnIndex?: number;
  deviceHash?: string;
}

export interface WarmupTurnResult {
  feedback: string;
  nextQuestion: string;
  translatedQuestionId: string;
  latencyMs: number;
}

export interface InterviewerTurnInput {
  audioBase64?: string;
  mimeType?: string;
  language?: string;
  text?: string;
  mode: CopilotMode;
  answerLanguage?: 'id' | 'en';
  targetRole?: string;
}

export interface InterviewerTurnResult {
  empty?: boolean;
  originalQuestion: string;
  translatedQuestionId: string;
  bullets: string[];
  latencyMs: number;
  model?: string;
}

export interface ApplicantTurnInput {
  audioBase64?: string;
  mimeType?: string;
  text?: string;
  sourceLang: string;
  targetLang: string;
  voiceId?: string;
  dubEnabled?: boolean;
}

export interface ApplicantTurnResult {
  empty?: boolean;
  sourceText: string;
  translatedText: string;
  audioBase64?: string;
  audioMimeType?: string;
  ttsProvider?: string;
  fallbackToBrowser?: boolean;
  latencyMs: number;
}

export interface CloneVoiceInput {
  name: string;
  language?: string;
  sampleText: string;
  recordedAudioBase64: string;
  shareToCommunity?: boolean;
}

export interface TopupCheckoutInput {
  packId: string;
  gateway?: 'midtrans';
  redirectUrl?: string;
}

export interface TopupCheckoutResult {
  ok: boolean;
  configured: boolean;
  gateway: 'midtrans';
  orderId: string;
  snapToken?: string;
  redirectUrl?: string;
  clientKey?: string;
  isProduction?: boolean;
  amountIdr?: number;
  dewAmount?: number;
  message?: string;
}

export interface TopupVerifyInput {
  orderId: string;
  paymentId?: string;
}

export interface TopupVerifyResult {
  ok: boolean;
  status: string;
  dewGranted?: number;
  state?: CopilotEntitlementStateDto;
  message?: string;
}

export interface CopilotRepository {
  getState: (deviceHash?: string) => Promise<CopilotEntitlementStateDto | null>;
  parseCv: (payload: ParseCvInput) => Promise<ParsedCvSummary>;
  updateCv: (payload: UpdateCvInput) => Promise<ParsedCvSummary | null>;
  startSession: (payload: StartCopilotSessionInput) => Promise<CopilotSessionStartResult>;
  heartbeat: (sessionId: string, payload: CopilotHeartbeatInput) => Promise<CopilotHeartbeatResult>;
  endSession: (sessionId: string) => Promise<void>;
  warmupTurn: (payload: WarmupTurnInput) => Promise<WarmupTurnResult>;
  turnInterviewer: (payload: InterviewerTurnInput) => Promise<InterviewerTurnResult>;
  turnApplicant: (payload: ApplicantTurnInput) => Promise<ApplicantTurnResult>;
  cloneVoice: (
    payload: CloneVoiceInput,
  ) => Promise<{ ok: boolean; id: string; state: CopilotEntitlementStateDto }>;
  deleteClonedVoice: (
    voiceId: string,
  ) => Promise<{ ok: boolean; state: CopilotEntitlementStateDto }>;
  topupCheckout: (payload: TopupCheckoutInput) => Promise<TopupCheckoutResult>;
  topupVerify: (payload: TopupVerifyInput) => Promise<TopupVerifyResult>;
}
