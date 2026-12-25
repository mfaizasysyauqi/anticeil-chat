import { useMutation } from '@tanstack/react-query';
import React from 'react';
import { toast } from 'sonner';
import {
  copilotApi,
  type CopilotMode,
  type CopilotEntitlementStateDto,
  type CopilotTargetApp,
} from '@/shared/api/copilot/copilot-api';
import type { CopilotTurnEntry } from '@/shared/ui/copilot-hud/CopilotFloatingHud';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter';
import type { CloudLiveAdapter } from '@/shared/api/voice/speech-adapter-cloud';

export interface UseInterviewCopilotStageHandlersParams {
  t: (text: string, params?: Record<string, any>) => string;
  adapterRef: React.MutableRefObject<CloudLiveAdapter | null>;
  effectiveMode: CopilotMode;
  targetApp: CopilotTargetApp;
  deviceHash: string;
  cvProfileSummaryText: string | undefined;
  selectedVoiceId: string;
  answerLanguage: 'id' | 'en';
  targetRole: string;
  stealthEnabled: boolean;
  setSelectedPreset: React.Dispatch<React.SetStateAction<CopilotMode>>;
  setActiveTab: React.Dispatch<React.SetStateAction<CopilotMode>>;
  setSessionId: React.Dispatch<React.SetStateAction<string | null>>;
  setIsTrialSession: React.Dispatch<React.SetStateAction<boolean>>;
  setEntitlementState: React.Dispatch<React.SetStateAction<CopilotEntitlementStateDto | null>>;
  setDewMinutes: React.Dispatch<React.SetStateAction<number>>;
  setWarmupRemainingSec: React.Dispatch<React.SetStateAction<number | null>>;
  setTrialRemainingSec: React.Dispatch<React.SetStateAction<number>>;
  setStealthEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  setViewMode: React.Dispatch<React.SetStateAction<'launcher' | 'hud'>>;
  setIsStarting: React.Dispatch<React.SetStateAction<boolean>>;
  setIsProcessing: React.Dispatch<React.SetStateAction<boolean>>;
  setLatestQuestion: React.Dispatch<React.SetStateAction<CopilotTurnEntry | null>>;
  setHistoryTurns: React.Dispatch<React.SetStateAction<CopilotTurnEntry[]>>;
  runWarmupTurnText: (candidateResponse?: string) => Promise<void>;
  handleDubbedAudioOutput: (payload: {
    subtitle: string;
    audioBase64: string | null;
    audioMimeType: string | null;
    ttsProvider: string;
    fallbackToBrowser: boolean;
  }) => Promise<void>;
}

export function useInterviewCopilotStageHandlers({
  t,
  adapterRef,
  effectiveMode,
  targetApp,
  deviceHash,
  cvProfileSummaryText,
  selectedVoiceId,
  answerLanguage,
  targetRole,
  stealthEnabled,
  setSelectedPreset,
  setActiveTab,
  setSessionId,
  setIsTrialSession,
  setEntitlementState,
  setDewMinutes,
  setWarmupRemainingSec,
  setTrialRemainingSec,
  setStealthEnabled,
  setViewMode,
  setIsStarting,
  setIsProcessing,
  setLatestQuestion,
  setHistoryTurns,
  runWarmupTurnText,
  handleDubbedAudioOutput,
}: UseInterviewCopilotStageHandlersParams) {
  const startSessionMutation = useMutation({
    mutationFn: (payload: Parameters<typeof copilotApi.startSession>[0]) =>
      copilotApi.startSession(payload),
  });
  const startSession = (payload: Parameters<typeof copilotApi.startSession>[0]) =>
    startSessionMutation.mutateAsync(payload);

  const turnApplicantMutation = useMutation({
    mutationFn: (payload: Parameters<typeof copilotApi.turnApplicant>[0]) =>
      copilotApi.turnApplicant(payload),
  });
  const turnApplicant = (payload: Parameters<typeof copilotApi.turnApplicant>[0]) =>
    turnApplicantMutation.mutateAsync(payload);

  const turnInterviewerMutation = useMutation({
    mutationFn: (payload: Parameters<typeof copilotApi.turnInterviewer>[0]) =>
      copilotApi.turnInterviewer(payload),
  });
  const turnInterviewer = (payload: Parameters<typeof copilotApi.turnInterviewer>[0]) =>
    turnInterviewerMutation.mutateAsync(payload);
  const handleLaunchMode = async (mode: CopilotMode) => {
    setIsStarting(true);
    try {
      setSelectedPreset(mode);
      setActiveTab(mode);

      const started = await startSession({
        mode,
        targetApp,
        deviceHash,
        cvContextSummary: cvProfileSummaryText,
      });
      setSessionId(started.session.id);
      setIsTrialSession(started.isTrial);
      if (started.state) {
        setEntitlementState(started.state);
        setDewMinutes(started.state.dewMinutesRemaining);
        setWarmupRemainingSec(started.state.warmupSecondsRemaining);
        setTrialRemainingSec(started.state.freeTrialRemainingSeconds);
      }
      if (isTauriRuntime() && targetApp !== 'colony_voice') {
        const stealthOk = await adapterRef.current!.setStealthMode(true);
        setStealthEnabled(stealthOk);
      }
      setViewMode('hud');
    } catch (err: any) {
      toast.error(err?.message || t('Tidak dapat memulai sesi Interview Copilot.'));
    } finally {
      setIsStarting(false);
    }
  };

  const handleSubmitManualPrompt = async (role: 'interviewer' | 'applicant', text: string) => {
    const adapter = adapterRef.current!;
    if (effectiveMode === 'warm_up') {
      await runWarmupTurnText(text);
      return;
    }

    setIsProcessing(true);
    try {
      if (adapter.isConnected) {
        if (role === 'applicant') {
          adapter.sendApplicantAudio({
            textOverride: text,
            mode: effectiveMode,
            sourceLang: 'id',
            targetLang: 'en',
            voiceId: selectedVoiceId,
            dubEnabled: true,
          });
        } else {
          adapter.sendInterviewerAudio({
            textOverride: text,
            mode: effectiveMode,
            answerLanguage,
            targetRole,
          });
        }
        return;
      }

      if (role === 'applicant') {
        const res = await turnApplicant({
          text,
          sourceLang: 'id',
          targetLang: 'en',
          voiceId: selectedVoiceId,
          dubEnabled: true,
        });
        await handleDubbedAudioOutput({
          subtitle: res.translatedText,
          audioBase64: res.audioBase64 || null,
          audioMimeType: res.audioMimeType || null,
          ttsProvider: res.ttsProvider || 'browser_fallback',
          fallbackToBrowser: Boolean(res.fallbackToBrowser),
        });
      } else {
        const res = await turnInterviewer({
          text,
          mode: effectiveMode,
          answerLanguage,
          targetRole,
        });
        const turn: CopilotTurnEntry = {
          id: `turn_${Date.now()}`,
          originalQuestion: res.originalQuestion,
          translatedQuestionId: res.translatedQuestionId,
          bullets: res.bullets,
          latencyMs: res.latencyMs,
          createdAt: new Date().toISOString(),
        };
        setLatestQuestion(turn);
        setHistoryTurns((prev) => [turn, ...prev].slice(0, 15));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses teks Copilot.'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleStealth = async () => {
    if (isTauriRuntime()) {
      const next = !stealthEnabled;
      const applied = await adapterRef.current!.setStealthMode(next);
      setStealthEnabled(next ? applied : false);
      toast.success(
        next
          ? t('Screen-Share Stealth AKTIF (tersembunyi dari capture OS)')
          : t('Screen-Share Stealth dimatikan')
      );
    } else {
      setStealthEnabled((v) => !v);
      toast.info(t('Di browser, bagikan Window/Tab spesifik bukan Entire Screen agar HUD tetap privat.'));
    }
  };

  return {
    handleLaunchMode,
    handleSubmitManualPrompt,
    handleToggleStealth,
  };
}
