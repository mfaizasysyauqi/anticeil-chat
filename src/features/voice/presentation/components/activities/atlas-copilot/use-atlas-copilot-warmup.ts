import React, { useCallback } from 'react';
import { toast } from 'sonner';
import { copilotApi } from '@/features/copilot/data/datasources/copilot-api';
import type { CopilotTurnEntry } from '@/features/copilot/presentation/components/CopilotFloatingHud';
import type { CloudLiveAdapter } from '@/features/voice/data/datasources/speech-adapter-cloud';

export interface UseAtlasCopilotWarmupParams {
  t: (text: string, params?: Record<string, any>) => string;
  cvProfileHeadline: string | undefined;
  deviceHash: string;
  warmupTurnIndex: number;
  setWarmupTurnIndex: React.Dispatch<React.SetStateAction<number>>;
  setLatestQuestion: (turn: CopilotTurnEntry) => void;
  setHistoryTurns: React.Dispatch<React.SetStateAction<CopilotTurnEntry[]>>;
  setIsProcessing: (processing: boolean) => void;
  bypassDubRef: React.MutableRefObject<boolean>;
  adapterRef: React.MutableRefObject<CloudLiveAdapter | null>;
  answerLangRef: React.MutableRefObject<'id' | 'en'>;
  targetRoleRef: React.MutableRefObject<string>;
}

export function useAtlasCopilotWarmup({
  t,
  cvProfileHeadline,
  deviceHash,
  warmupTurnIndex,
  setWarmupTurnIndex,
  setLatestQuestion,
  setHistoryTurns,
  setIsProcessing,
  bypassDubRef,
  adapterRef,
  answerLangRef,
  targetRoleRef,
}: UseAtlasCopilotWarmupParams) {
  const runWarmupTurnText = useCallback(
    async (candidateResponse?: string) => {
      setIsProcessing(true);
      try {
        const res = await copilotApi.warmupTurn({
          candidateResponse,
          targetRole: targetRoleRef.current || cvProfileHeadline,
          language: answerLangRef.current,
          turnIndex: warmupTurnIndex,
          deviceHash,
        });
        setWarmupTurnIndex((i) => i + 1);
        const turn: CopilotTurnEntry = {
          id: `wu_${Date.now()}`,
          originalQuestion: res.nextQuestion,
          translatedQuestionId: res.translatedQuestionId,
          bullets: [],
          warmupFeedback: res.feedback,
          latencyMs: res.latencyMs,
          createdAt: new Date().toISOString(),
        };
        setLatestQuestion(turn);
        setHistoryTurns((prev) => [turn, ...prev].slice(0, 15));
        if (!bypassDubRef.current && res.nextQuestion) {
          void adapterRef.current?.speakText(res.nextQuestion, answerLangRef.current === 'id' ? 'id-ID' : 'en-US');
        }
      } catch (err: any) {
        toast.error(err?.message || t('Gagal menghasilkan pertanyaan Warm-up.'));
      } finally {
        setIsProcessing(false);
      }
    },
    [cvProfileHeadline, deviceHash, t, warmupTurnIndex]
  );

  return { runWarmupTurnText };
}
