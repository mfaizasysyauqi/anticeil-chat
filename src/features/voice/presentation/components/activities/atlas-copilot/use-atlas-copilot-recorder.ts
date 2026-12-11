import React from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import {
  useAudioCaptureRecorder,
} from '@/features/voice/presentation/hooks/use-audio-capture-recorder';
import type { CallParticipant } from '@/features/voice/domain/entities/index';
import {
  copilotApi,
  type CopilotMode,
} from '@/features/copilot/data/datasources/copilot-api';
import type { CopilotTurnEntry, CopilotDubSubtitleEntry } from '@/features/copilot/presentation/components/CopilotFloatingHud';
import {
  createSpeechEngineAdapter,
  hasWebSpeechRecognition,
} from '@/features/voice/data/datasources/speech-adapter';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const str = String(reader.result || '');
      const idx = str.indexOf(',');
      resolve(idx >= 0 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(new Error('Failed to read audio blob'));
    reader.readAsDataURL(blob);
  });
}

interface UseAtlasCopilotRecorderOptions {
  participants: CallParticipant[];
  autoVad: boolean;
  adapterRef: React.MutableRefObject<ReturnType<typeof createSpeechEngineAdapter> | null>;
  effectiveModeRef: React.MutableRefObject<CopilotMode>;
  selectedVoiceRef: React.MutableRefObject<string>;
  answerLangRef: React.MutableRefObject<'id' | 'en'>;
  targetRoleRef: React.MutableRefObject<string>;
  bypassDubRef: React.MutableRefObject<boolean>;
  runWarmupTurnText: (candidateResponse?: string) => Promise<void>;
  setLatestSubtitle: React.Dispatch<React.SetStateAction<CopilotDubSubtitleEntry | null>>;
  setLatestQuestion: React.Dispatch<React.SetStateAction<CopilotTurnEntry | null>>;
  setHistoryTurns: React.Dispatch<React.SetStateAction<CopilotTurnEntry[]>>;
  setIsProcessing: (processing: boolean) => void;
}

export function useAtlasCopilotRecorder({
  participants,
  autoVad,
  adapterRef,
  effectiveModeRef,
  selectedVoiceRef,
  answerLangRef,
  targetRoleRef,
  bypassDubRef,
  runWarmupTurnText,
  setLatestSubtitle,
  setLatestQuestion,
  setHistoryTurns,
  setIsProcessing,
}: UseAtlasCopilotRecorderOptions) {
  const { t } = useTranslation();

  return useAudioCaptureRecorder({
    participants,
    autoVad,
    vadSilenceMs: 1200,
    vadMinSpeechMs: 450,
    onSegmentReady: async (blob, source) => {
      const mode = effectiveModeRef.current;
      const adapter = adapterRef.current!;

      if (mode === 'warm_up') {
        if (!hasWebSpeechRecognition()) {
          setIsProcessing(true);
          try {
            const b64 = await blobToBase64(blob);
            const stt = await copilotApi.turnApplicant({
              audioBase64: b64,
              mimeType: blob.type,
              sourceLang: 'en',
              targetLang: 'en',
              dubEnabled: false,
            });
            if (stt.sourceText) {
              await runWarmupTurnText(stt.sourceText);
            }
          } finally {
            setIsProcessing(false);
          }
        }
        return;
      }

      try {
        setIsProcessing(true);
        const audioBase64 = await blobToBase64(blob);

        const isApplicantAudio =
          mode === 'live_dub' || (mode === 'full_assist' && source === 'mic');

        if (adapter.isConnected) {
          if (isApplicantAudio) {
            adapter.sendApplicantAudio({
              audioBase64,
              mimeType: blob.type,
              mode,
              sourceLang: 'id',
              targetLang: 'en',
              voiceId: selectedVoiceRef.current,
              dubEnabled: true,
            });
          } else {
            adapter.sendInterviewerAudio({
              audioBase64,
              mimeType: blob.type,
              mode,
              answerLanguage: answerLangRef.current,
              targetRole: targetRoleRef.current,
            });
          }
        } else {
          if (isApplicantAudio) {
            const res = await copilotApi.turnApplicant({
              audioBase64,
              mimeType: blob.type,
              sourceLang: 'id',
              targetLang: 'en',
              voiceId: selectedVoiceRef.current,
              dubEnabled: true,
            });
            if (!res.empty) {
              setLatestSubtitle({
                id: `sub_${Date.now()}`,
                sourceText: res.sourceText,
                translatedText: res.translatedText,
                ttsProvider: res.ttsProvider,
                createdAt: new Date().toISOString(),
              });
              if (!bypassDubRef.current) {
                if (res.audioBase64) {
                  await adapter.playAudioBase64(res.audioBase64, res.audioMimeType);
                } else if (res.translatedText) {
                  await adapter.speakText(res.translatedText, 'en-US');
                }
              }
            }
          } else {
            const res = await copilotApi.turnInterviewer({
              audioBase64,
              mimeType: blob.type,
              mode,
              answerLanguage: answerLangRef.current,
              targetRole: targetRoleRef.current,
            });
            if (!res.empty) {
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
          }
        }
      } catch (err: any) {
        toast.error(err?.message || t('Gagal memproses segmen suara Copilot.'));
      } finally {
        setIsProcessing(false);
      }
    },
    onError: (msg) => toast.error(msg),
  });
}
