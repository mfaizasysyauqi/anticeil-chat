import React, { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/chat/chat-types';
import type { CallParticipant } from '../../types';
import { useTranslation } from '@/core/i18n';
import {
  useAudioCaptureRecorder,
  type AudioCaptureSource,
} from '../../hooks/use-audio-capture-recorder';
import {
  createSpeechEngineAdapter,
  isTauriRuntime,
  hasWebSpeechRecognition,
} from '@/services/speechAdapter';
import {
  copilotApi,
  type CopilotEntitlementStateDto,
  type CopilotMode,
  type CopilotTargetApp,
  type ParsedCvSummary,
} from '@/features/copilot/api/copilot-api';
import { AtlasCopilotLauncherModal } from '@/components/copilot/AtlasCopilotLauncherModal';
import {
  CopilotFloatingHud,
  type CopilotTurnEntry,
  type CopilotDubSubtitleEntry,
} from '@/components/copilot/CopilotFloatingHud';

export interface AtlasCopilotStageProps {
  channel?: ColonyChannel | null;
  participants?: CallParticipant[];
  initialPreset?: CopilotMode;
  isFloating?: boolean;
  onClose?: () => void;
}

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

function mapModeToTabAndToggle(mode: CopilotMode): {
  tab: 'warm_up' | 'interview' | 'live_dub';
  dubToggle: boolean;
} {
  if (mode === 'warm_up') return { tab: 'warm_up', dubToggle: false };
  if (mode === 'live_dub') return { tab: 'live_dub', dubToggle: true };
  if (mode === 'full_assist') return { tab: 'interview', dubToggle: true };
  return { tab: 'interview', dubToggle: false };
}

function resolveEffectiveMode(
  tab: 'warm_up' | 'interview' | 'live_dub',
  dubToggle: boolean
): CopilotMode {
  if (tab === 'warm_up') return 'warm_up';
  if (tab === 'live_dub') return 'live_dub';
  return dubToggle ? 'full_assist' : 'interview';
}

export function AtlasCopilotStage({
  channel,
  participants = [],
  initialPreset = 'interview',
  isFloating = false,
  onClose,
}: AtlasCopilotStageProps) {
  const { t } = useTranslation();
  const adapterRef = useRef<ReturnType<typeof createSpeechEngineAdapter> | null>(null);
  if (!adapterRef.current) {
    adapterRef.current = createSpeechEngineAdapter();
  }

  const [viewMode, setViewMode] = useState<'launcher' | 'hud'>('launcher');
  const [selectedPreset, setSelectedPreset] = useState<CopilotMode>(initialPreset);
  const [activeTab, setActiveTab] = useState<'warm_up' | 'interview' | 'live_dub'>(
    () => mapModeToTabAndToggle(initialPreset).tab
  );
  const [liveDubToggle, setLiveDubToggle] = useState<boolean>(
    () => mapModeToTabAndToggle(initialPreset).dubToggle
  );
  const effectiveMode = resolveEffectiveMode(activeTab, liveDubToggle);

  const [targetApp, setTargetApp] = useState<CopilotTargetApp>(() =>
    channel && !String(channel.id || '').startsWith('standalone-') ? 'colony_voice' : 'google_meet'
  );
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>('kokoro_af_heart');
  const [targetRole, setTargetRole] = useState<string>('');
  const [answerLanguage, setAnswerLanguage] = useState<'id' | 'en'>('id');

  const [entitlementState, setEntitlementState] = useState<CopilotEntitlementStateDto | null>(null);
  const [cvProfile, setCvProfile] = useState<ParsedCvSummary | null>(null);
  const [deviceHash, setDeviceHash] = useState<string>('');
  const [stealthEnabled, setStealthEnabled] = useState<boolean>(false);
  const [hasVirtualMic, setHasVirtualMic] = useState<boolean>(false);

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

  // Bootstrap device hash, Tauri capabilities, and copilot entitlement state
  useEffect(() => {
    let active = true;
    const adapter = adapterRef.current!;

    void (async () => {
      const hash = await adapter.getDeviceHardwareHash();
      if (!active) return;
      setDeviceHash(hash);

      if (isTauriRuntime()) {
        const devs = await adapter.listAudioDevices();
        if (active) {
          setHasVirtualMic(devs.some((d) => d.isVirtual));
        }
      }

      const st = await copilotApi.getState(hash);
      if (!active || !st) return;
      setEntitlementState(st);
      setDewMinutes(st.dewMinutesRemaining);
      setWarmupRemainingSec(st.warmupSecondsRemaining);
      setTrialRemainingSec(st.freeTrialRemainingSeconds);
      if (st.cvProfile) {
        setCvProfile(st.cvProfile);
        if (!targetRoleRef.current && st.cvProfile.headline) {
          setTargetRole(st.cvProfile.headline);
        }
      }
    })();

    return () => {
      active = false;
      adapter.stopRecognition();
      adapter.stopSpeaking();
      adapter.disconnect();
      if (sessionIdRef.current) {
        void copilotApi.endSession(sessionIdRef.current);
      }
      if (isTauriRuntime()) {
        void adapter.setStealthMode(false);
      }
    };
  }, []);

  // Update launcher choice if external preset changes
  useEffect(() => {
    setSelectedPreset(initialPreset);
    const mapped = mapModeToTabAndToggle(initialPreset);
    setActiveTab(mapped.tab);
    setLiveDubToggle(mapped.dubToggle);
  }, [initialPreset]);

  const handleDubbedAudioOutput = useCallback(
    async (payload: {
      subtitle: string;
      audioBase64: string | null;
      audioMimeType: string | null;
      ttsProvider: string;
      fallbackToBrowser: boolean;
    }) => {
      setLatestSubtitle({
        id: `sub_${Date.now()}`,
        sourceText: '',
        translatedText: payload.subtitle,
        ttsProvider: payload.ttsProvider,
        createdAt: new Date().toISOString(),
      });

      if (bypassDubRef.current || !payload.subtitle) return;
      const adapter = adapterRef.current!;
      if (isTauriRuntime() && payload.audioBase64) {
        const routed = await adapter.routeTtsToVirtualMic({
          audioBase64: payload.audioBase64,
          text: payload.subtitle,
        });
        if (routed) return;
      }
      if (payload.audioBase64) {
        await adapter.playAudioBase64(payload.audioBase64, payload.audioMimeType || 'audio/mpeg');
      } else {
        await adapter.speakText(payload.subtitle, 'en-US');
      }
    },
    []
  );

  // Audio recorder (shared Mic / Tab / Colony Peers segmenter)
  const recorder = useAudioCaptureRecorder({
    participants,
    autoVad,
    vadSilenceMs: 1200,
    vadMinSpeechMs: 450,
    onSegmentReady: async (blob, source) => {
      const mode = effectiveModeRef.current;
      const adapter = adapterRef.current!;

      // Warm-up local turn
      if (mode === 'warm_up') {
        // In browser Warm-up, WebSpeech handles voice recognition cleanly;
        // if WebSpeech isn't running or user sent recorded audio, submit via STT/turn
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

        // Decide whether this audio belongs to Interviewer (`tab` or `peers` or interview `mic`) vs Applicant (`mic` in live_dub/full_assist)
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
          // HTTP fallback when WebSocket isn't connected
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

  const runWarmupTurnText = useCallback(
    async (candidateResponse?: string) => {
      setIsProcessing(true);
      try {
        const res = await copilotApi.warmupTurn({
          candidateResponse,
          targetRole: targetRoleRef.current || cvProfile?.headline,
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
    [cvProfile?.headline, deviceHash, t, warmupTurnIndex]
  );

  // Connect WebSocket when entering HUD and keep 5s metering heartbeat active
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
          recorder.stopRecording();
          adapter.stopRecognition();
          toast.error(
            code === 'FREE_TRIAL_COOLDOWN'
              ? t('Batas uji coba gratis habis (cooldown). Isi saldo Dew untuk lanjut.')
              : t('Kuota atau saldo Dew sesi ini habis.')
          );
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
              recorder.stopRecording();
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

  // Sync mode/tab changes into active session over WS
  useEffect(() => {
    const adapter = adapterRef.current;
    if (viewMode === 'hud' && sessionId && adapter?.isConnected) {
      adapter.sendSessionInit({
        sessionId,
        mode: effectiveMode,
        targetApp,
        answerLanguage,
        voiceId: selectedVoiceId,
        targetRole,
        deviceHash,
      });
    }
  }, [effectiveMode, targetApp, answerLanguage, selectedVoiceId, targetRole, deviceHash, sessionId, viewMode]);

  const handleLaunchMode = async (mode: CopilotMode) => {
    setIsStarting(true);
    try {
      const mapped = mapModeToTabAndToggle(mode);
      setSelectedPreset(mode);
      setActiveTab(mapped.tab);
      setLiveDubToggle(mapped.dubToggle);

      const started = await copilotApi.startSession({
        mode,
        targetApp,
        deviceHash,
        cvContextSummary: cvProfile?.summaryText,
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
      toast.error(err?.message || t('Tidak dapat memulai sesi Atlas Copilot.'));
    } finally {
      setIsStarting(false);
    }
  };

  const handleToggleRecording = async (sourceOverride?: AudioCaptureSource) => {
    const adapter = adapterRef.current!;
    if (recorder.isRecording) {
      recorder.stopRecording();
      adapter.stopRecognition();
      return;
    }

    if (effectiveMode === 'warm_up' && hasWebSpeechRecognition()) {
      const startedRec = adapter.startRecognition({
        lang: answerLanguage === 'id' ? 'id-ID' : 'en-US',
        onTranscript: (text, isFinal) => {
          if (isFinal && text.trim().length > 2) {
            void runWarmupTurnText(text.trim());
          }
        },
      });
      if (startedRec) {
        toast.success(t('Web Speech Warm-up aktif — silakan bicara jawaban Anda!'));
      }
    }

    const chosenSource =
      sourceOverride ||
      (effectiveMode === 'live_dub'
        ? 'mic'
        : targetApp === 'colony_voice' && participants.length > 0
        ? 'peers'
        : selectedSource);

    if (chosenSource === 'tab' && isTauriRuntime()) {
      await adapter.startSystemLoopback();
    }

    await recorder.startRecording(chosenSource);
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
        const res = await copilotApi.turnApplicant({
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
        const res = await copilotApi.turnInterviewer({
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

  if (viewMode === 'launcher') {
    return (
      <AtlasCopilotLauncherModal
        state={entitlementState}
        cvProfile={cvProfile}
        selectedMode={selectedPreset}
        selectedTargetApp={targetApp}
        selectedVoiceId={selectedVoiceId}
        targetRole={targetRole}
        isStarting={isStarting}
        isCompact={isFloating}
        onSelectMode={setSelectedPreset}
        onSelectTargetApp={setTargetApp}
        onSelectVoiceId={setSelectedVoiceId}
        onTargetRoleChange={setTargetRole}
        onCvUpdated={(cv) => setCvProfile(cv)}
        onStateUpdated={(st) => {
          setEntitlementState(st);
          setDewMinutes(st.dewMinutesRemaining);
          setWarmupRemainingSec(st.warmupSecondsRemaining);
          setTrialRemainingSec(st.freeTrialRemainingSeconds);
        }}
        onLaunch={handleLaunchMode}
      />
    );
  }

  return (
    <CopilotFloatingHud
      activeTab={activeTab}
      liveDubToggle={liveDubToggle}
      effectiveMode={effectiveMode}
      targetApp={targetApp}
      planTier={entitlementState?.wallet?.planTier || 'free'}
      dewMinutesRemaining={dewMinutes}
      warmupSecondsRemaining={warmupRemainingSec}
      freeTrialRemainingSeconds={trialRemainingSec}
      isTrialSession={isTrialSession}
      isTauriDesktop={isTauriRuntime()}
      stealthEnabled={stealthEnabled}
      wsConnected={wsConnected}
      isRecording={recorder.isRecording}
      isProcessing={isProcessing}
      activeSource={recorder.isRecording ? recorder.activeSource : selectedSource}
      audioLevel={recorder.audioLevel}
      autoVad={autoVad}
      bypassDubAudio={bypassDubAudio}
      answerLanguage={answerLanguage}
      latestQuestion={latestQuestion}
      historyTurns={historyTurns}
      latestSubtitle={latestSubtitle}
      hasVirtualMicDetected={hasVirtualMic}
      onTabChange={(tab) => setActiveTab(tab)}
      onLiveDubToggleChange={(enabled) => setLiveDubToggle(enabled)}
      onToggleStealth={() => void handleToggleStealth()}
      onOpenLauncher={() => {
        recorder.stopRecording();
        adapterRef.current?.stopRecognition();
        setViewMode('launcher');
      }}
      onToggleRecording={(src) => void handleToggleRecording(src)}
      onChangeSource={(src) => {
        setSelectedSource(src);
        if (recorder.isRecording) {
          void recorder.startRecording(src);
        }
      }}
      onToggleAutoVad={() => setAutoVad((v) => !v)}
      onToggleBypassDub={() => {
        setBypassDubAudio((v) => !v);
        adapterRef.current?.stopSpeaking();
      }}
      onToggleAnswerLanguage={() => setAnswerLanguage((l) => (l === 'id' ? 'en' : 'id'))}
      onSubmitManualPrompt={(role, txt) => void handleSubmitManualPrompt(role, txt)}
      onRequestNextWarmup={() => void runWarmupTurnText()}
      onClose={onClose}
      isFloating={isFloating}
    />
  );
}
