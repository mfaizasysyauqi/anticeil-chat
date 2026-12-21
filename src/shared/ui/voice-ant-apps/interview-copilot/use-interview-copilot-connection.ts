import React, { useEffect } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import {
  copilotApi,
  type CopilotMode,
  type CopilotTargetApp,
} from '@/shared/api/copilot/copilot-api';
import type { CopilotTurnEntry, CopilotDubSubtitleEntry } from '@/shared/ui/copilot-hud/CopilotFloatingHud';
import {
  createSpeechEngineAdapter,
} from '@/shared/api/voice/speech-adapter';

interface UseInterviewCopilotConnectionOptions {
  viewMode: 'launcher' | 'hud';
  sessionId: string | null;
  effectiveMode: CopilotMode;
  effectiveModeRef: React.MutableRefObject<CopilotMode>;
  targetApp: CopilotTargetApp;
  answerLanguage: 'id' | 'en';
  selectedVoiceId: string;
  targetRole: string;
  deviceHash: string;
  latestQuestion: CopilotTurnEntry | null;
  adapterRef: React.MutableRefObject<ReturnType<typeof createSpeechEngineAdapter> | null>;
  runWarmupTurnText: () => Promise<void>;
  stopRecording: () => void;
  handleDubbedAudioOutput: (payload: {
    subtitle: string;
    audioBase64: string | null;
    audioMimeType: string | null;
    ttsProvider: string;
    fallbackToBrowser: boolean;
  }) => Promise<void>;
  setWsConnected: (connected: boolean) => void;
  setDewMinutes: (minutes: number) => void;
  setWarmupRemainingSec: (seconds: number | null) => void;
  setTrialRemainingSec: (seconds: number) => void;
  setViewMode: (mode: 'launcher' | 'hud') => void;
  setLatestQuestion: React.Dispatch<React.SetStateAction<CopilotTurnEntry | null>>;
  setHistoryTurns: React.Dispatch<React.SetStateAction<CopilotTurnEntry[]>>;
  setIsProcessing: (processing: boolean) => void;
  setLatestSubtitle: React.Dispatch<React.SetStateAction<CopilotDubSubtitleEntry | null>>;
}

export function useInterviewCopilotConnection({
  viewMode,
  sessionId,
  effectiveMode,
  effectiveModeRef,
  targetApp,
  answerLanguage,
  selectedVoiceId,
  targetRole,
  deviceHash,
  latestQuestion,
  adapterRef,
  runWarmupTurnText,
  stopRecording,
  handleDubbedAudioOutput,
  setWsConnected,
  setDewMinutes,
  setWarmupRemainingSec,
  setTrialRemainingSec,
  setViewMode,
  setLatestQuestion,
  setHistoryTurns,
  setIsProcessing,
  setLatestSubtitle,
}: UseInterviewCopilotConnectionOptions) {
  const { t } = useTranslation();

  useEffect(() => {
    if (viewMode !== 'hud' || !sessionId) return;
    const adapter = adapterRef.current!;

    if (effectiveMode !== 'warm_up') {
      adapter.connect({
        onConnectionStateChange: (connected) => setWsConnected(connected),
        onQuotaUpdate: (q) => {
          setDewMinutes(q.dewMinutesRemaining);
          setWarmupRemainingSec(q.warmupSecondsRemaining);
          setTrialRemainingSec(q.freeTrialRemainingSeconds);
        },
        onQuotaExhausted: (code) => {
          stopRecording();
          adapter.stopRecognition();

          let message = t('Kuota atau saldo Dew sesi ini habis.');

          if (code === 'FREE_TRIAL_COOLDOWN') {
            message = t('Batas uji coba gratis habis (cooldown). Isi saldo Dew untuk lanjut.');
          } else if (code === 'WATER_DAILY_LIMIT') {
            message = t(
              'Batas harian Water Dew habis. Lanjutkan dengan Honey Dew atau upgrade paket.'
            );
          }

          toast.error(message);
          setViewMode('launcher');
        },
        onInterviewerTranscript: (msg) => {
          const turn: CopilotTurnEntry = {
            id: msg.turnId,
            originalQuestion: msg.original,
            translatedQuestionId: msg.translatedId,
            bullets: [],
            latencyMs: msg.latencyMs,
            createdAt: new Date().toISOString(),
          };
          setLatestQuestion(turn);
          setHistoryTurns((prev) => [turn, ...prev.filter((p) => p.id !== msg.turnId)].slice(0, 15));
          setIsProcessing(false);
        },
        onCvSuggestionBullets: (msg) => {
          setLatestQuestion((prev) =>
            prev && prev.id === msg.turnId
              ? { ...prev, bullets: msg.bullets, latencyMs: msg.latencyMs }
              : prev
          );
          setHistoryTurns((prev) =>
            prev.map((item) =>
              item.id === msg.turnId ? { ...item, bullets: msg.bullets } : item
            )
          );
          setIsProcessing(false);
        },
        onApplicantTranscript: (msg) => {
          setLatestSubtitle((prev) => ({
            id: msg.turnId,
            sourceText: msg.sourceText,
            translatedText: msg.translatedText || prev?.translatedText || '',
            createdAt: new Date().toISOString(),
          }));
        },
        onDubbedAudioChunk: (msg) => {
          setIsProcessing(false);
          setLatestSubtitle((prev) => ({
            id: msg.turnId,
            sourceText: prev?.sourceText || '',
            translatedText: msg.subtitle,
            ttsProvider: msg.ttsProvider,
            createdAt: new Date().toISOString(),
          }));
          void handleDubbedAudioOutput(msg);
        },
      });

      adapter.sendSessionInit({
        sessionId,
        mode: effectiveMode,
        targetApp,
        sourceLang: 'id',
        targetLang: 'en',
        answerLanguage,
        voiceId: selectedVoiceId,
        targetRole,
        deviceHash,
      });
    } else if (!latestQuestion) {
      void runWarmupTurnText();
    }

    const hbTimer = setInterval(() => {
      if (effectiveModeRef.current !== 'warm_up' && adapter.isConnected) {
        adapter.sendHeartbeat(5, effectiveModeRef.current);
      } else {
        void copilotApi
          .heartbeat(sessionId, {
            deltaSeconds: 5,
            mode: effectiveModeRef.current,
            deviceHash,
          })
          .then((res) => {
            setDewMinutes(res.dewMinutesRemaining);
            setWarmupRemainingSec(res.warmupSecondsRemaining);
            setTrialRemainingSec(res.freeTrialRemainingSeconds);
            if (res.exhausted) {
              stopRecording();
              adapter.stopRecognition();
              toast.error(t('Kuota / saldo Dew sesi habis.'));
              setViewMode('launcher');
            }
          })
          .catch(() => {});
      }
    }, 5000);

    return () => {
      clearInterval(hbTimer);
      adapter.disconnect();
      setWsConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, sessionId]);
}
