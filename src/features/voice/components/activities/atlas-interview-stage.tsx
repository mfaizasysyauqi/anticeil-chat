import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { Socket } from 'socket.io-client';
import {
  Briefcase,
  Mic,
  MicOff,
  MonitorSpeaker,
  Square,
  Sparkles,
  Send,
  Copy,
  Check,
  RotateCcw,
  Settings2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Users,
  Trash2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import type { ColonyChannel } from '@/chat/chat-types';
import { getStoredAiConfig, getProviderMeta } from '@/features/atlas-agent/services/ai-storage';
import { executeAtlasAgentCommand } from '@/features/atlas-agent/services/atlas-agent-service';
import { AtlasModelSelector } from '@/features/atlas-agent/components/atlas-model-selector';
import { AiMarkdown } from '@/features/atlas-agent/components/ai-markdown';
import { transcribeAudioWithActiveProvider } from '@/features/voice/services/whisper-service';
import {
  atlasVoiceApi,
  isBackendUnavailableError,
  type AtlasInterviewEntry,
} from '@/features/voice/api/atlas-voice-api';
import { useAudioCaptureRecorder } from '@/features/voice/hooks/use-audio-capture-recorder';
import type { CallParticipant } from '@/features/voice/types';

export interface AtlasInterviewStageProps {
  channel?: ColonyChannel | null;
  socket?: Socket | null;
  currentUser?: { id?: string; firstName?: string; lastName?: string; email?: string } | null;
  currentUserName?: string;
  participants?: CallParticipant[];
}

const CONTEXT_STORAGE_KEY = 'anticeil_atlas_interview_context_v1';
const QA_FALLBACK_STORAGE_KEY = 'anticeil_atlas_interview_qa_v1';

const SAMPLE_QUESTIONS = [
  'Ceritakan tentang diri Anda dan pengalaman paling relevan untuk posisi ini.',
  'Apa tantangan teknis tersulit yang pernah Anda selesaikan, dan bagaimana pendekatannya?',
  'Mengapa Anda tertarik bergabung dengan perusahaan kami?',
];

export function AtlasInterviewStage({
  channel,
  participants = [],
}: AtlasInterviewStageProps) {
  const { t } = useTranslation();
  const channelId = channel?.id || 'standalone';

  const [roleTitle, setRoleTitle] = useState(() => {
    try {
      const saved = localStorage.getItem(CONTEXT_STORAGE_KEY);
      return saved ? JSON.parse(saved).roleTitle || '' : '';
    } catch {
      return '';
    }
  });
  const [candidateBio, setCandidateBio] = useState(() => {
    try {
      const saved = localStorage.getItem(CONTEXT_STORAGE_KEY);
      return saved ? JSON.parse(saved).candidateBio || '' : '';
    } catch {
      return '';
    }
  });

  const [isContextOpen, setIsContextOpen] = useState(false);
  const [speechLang, setSpeechLang] = useState<'id-ID' | 'en-US'>('id-ID');
  const [isMicListening, setIsMicListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [questionInput, setQuestionInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingState, setIsLoadingState] = useState(true);
  const [qaList, setQaList] = useState<AtlasInterviewEntry[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const micBaseTextRef = useRef<string>('');
  const micFinalTextRef = useRef<string>('');
  const micPendingSourceRef = useRef<'speech_api' | 'whisper_mic'>('speech_api');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const contextHydratedRef = useRef(false);

  const [aiConfig, setAiConfig] = useState(() => getStoredAiConfig());
  const providerMeta = getProviderMeta(aiConfig.provider);

  const hasRemoteCallAudio = useMemo(
    () => participants.some((p) => p.hasAudio && p.stream?.getAudioTracks().some((tr) => tr.readyState === 'live')),
    [participants],
  );

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {}
    };
  }, []);

  // Hydrate context & Q&A history from PostgreSQL
  useEffect(() => {
    let active = true;
    setIsLoadingState(true);
    atlasVoiceApi
      .getInterviewState(channelId)
      .then((data) => {
        if (!active) return;
        const ctx = data.context;
        if (ctx.roleTitle) setRoleTitle(ctx.roleTitle);
        if (ctx.candidateBio) setCandidateBio(ctx.candidateBio);
        if (ctx.speechLang) setSpeechLang(ctx.speechLang);
        setQaList(Array.isArray(data.qaList) ? data.qaList : []);
        contextHydratedRef.current = true;
      })
      .catch(() => {
        if (!active) return;
        contextHydratedRef.current = true;
        try {
          const raw = localStorage.getItem(`${QA_FALLBACK_STORAGE_KEY}_${channelId}`);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) setQaList(parsed);
          }
        } catch {}
      })
      .finally(() => {
        if (active) setIsLoadingState(false);
      });

    return () => {
      active = false;
    };
  }, [channelId]);

  // Persist context locally & debounced to backend PostgreSQL
  useEffect(() => {
    try {
      localStorage.setItem(CONTEXT_STORAGE_KEY, JSON.stringify({ roleTitle, candidateBio, speechLang }));
    } catch {}
    if (!contextHydratedRef.current) return;
    const timer = setTimeout(() => {
      atlasVoiceApi.saveInterviewContext({ roleTitle, candidateBio, speechLang }).catch(() => {});
    }, 450);
    return () => clearTimeout(timer);
  }, [roleTitle, candidateBio, speechLang]);

  const handleGenerateAnswer = useCallback(
    async (
      promptOverride?: string,
      speaker: 'Interviewer' | 'Kandidat' = 'Interviewer',
    ) => {
      const q = (promptOverride ?? questionInput).trim();
      if (!q || isGenerating) return;

      setIsGenerating(true);
      if (!promptOverride) setQuestionInput('');

      const recentHistory = qaList.slice(0, 4).map((h) => ({
        question: h.question,
        answer: h.answer,
        speaker: h.speaker,
      }));

      try {
        let entry: AtlasInterviewEntry;

        try {
          const serverRes = await atlasVoiceApi.generateInterviewAnswer({
            question: q,
            speaker,
            roleTitle,
            candidateBio,
            speechLang,
            channelId,
            recentHistory,
            provider: aiConfig.provider,
            model: aiConfig.model,
            apiKey: aiConfig.apiKey,
            baseUrl: aiConfig.baseUrl,
          });
          entry = serverRes.entry;
        } catch (err: any) {
          if (!isBackendUnavailableError(err)) {
            throw err;
          }
          // Offline fallback direct LLM
          const historyBlock =
            recentHistory.length > 0
              ? `Konteks Q&A sebelumnya:\n${recentHistory
                  .slice()
                  .reverse()
                  .map((h) => `Q: ${h.question}\nA: ${h.answer.slice(0, 400)}`)
                  .join('\n---\n')}`
              : '';
          const systemPrompt = [
            'Anda adalah Atlas Interview, asisten wawancara real-time.',
            'Tugas Anda: berikan jawaban interview yang ringkas, percaya diri, dan langsung siap diucapkan kandidat.',
            roleTitle ? `Posisi yang dilamar: ${roleTitle}` : '',
            candidateBio ? `Latar belakang / CV kandidat: ${candidateBio}` : '',
            historyBlock,
            `Pembicara terdeteksi: ${speaker}`,
            'Format jawaban:',
            '1. **Poin Inti** (2-3 bullet singkat agar cepat dibaca sekilas)',
            '2. **Draft Jawaban Siap Ucap** (gunakan metode STAR jika pertanyaan behavioral, natural, padat)',
            `Pertanyaan / Konteks: "${q}"`,
          ]
            .filter(Boolean)
            .join('\n\n');

          const res = await executeAtlasAgentCommand({
            messages: [
              {
                id: `ic_${Date.now()}`,
                role: 'user',
                content: systemPrompt,
                createdAt: new Date().toISOString(),
              },
            ],
            context: { colonies: [], channels: [], friends: [], apps: [] },
            config: aiConfig,
            systemPromptOverride:
              'Anda adalah Atlas Interview real-time. Berikan jawaban wawancara yang akurat, ringkas, dan siap diucapkan kandidat tanpa menjalankan perintah atau tool apa pun.',
            disableTools: true,
          });

          const reply = (res.replyText || '').trim();
          if (
            !reply ||
            reply.startsWith('API Key untuk') ||
            reply.startsWith('Gagal menghubungi') ||
            reply.startsWith('Koneksi jaringan')
          ) {
            throw new Error(reply || t('Gagal menghasilkan jawaban AI.'));
          }

          entry = {
            id: `qa_${Date.now()}`,
            channelId,
            speaker,
            question: q,
            answer: reply,
            roleTitle: roleTitle || undefined,
            createdAt: new Date().toISOString(),
          };
        }

        setQaList((prev) => {
          const next = [entry, ...prev.filter((i) => i.id !== entry.id)].slice(0, 100);
          try {
            localStorage.setItem(`${QA_FALLBACK_STORAGE_KEY}_${channelId}`, JSON.stringify(next));
          } catch {}
          return next;
        });
      } catch (err: any) {
        toast.error(err?.message || t('Gagal menghasilkan jawaban AI.'));
      } finally {
        setIsGenerating(false);
      }
    },
    [aiConfig, candidateBio, channelId, isGenerating, qaList, questionInput, roleTitle, speechLang, t],
  );

  // Shared Whisper MediaRecorder for Interviewer (Tab/Call) + Candidate Mic fallback
  const {
    isRecording,
    activeSource,
    audioLevel,
    startRecording,
    stopRecording,
  } = useAudioCaptureRecorder({
    participants,
    autoVad: false,
    onSegmentReady: async (blob, source) => {
      setIsTranscribing(true);
      try {
        const langCode = speechLang === 'en-US' ? 'en' : 'id';
        const transcript = await transcribeAudioWithActiveProvider(blob, langCode, aiConfig);
        if (!transcript) {
          toast.info(t('Tidak ada suara terdeteksi.'));
          return;
        }
        if (source === 'mic') {
          setQuestionInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        } else {
          await handleGenerateAnswer(transcript, 'Interviewer');
        }
      } catch (err: any) {
        toast.error(err?.message || t('Gagal mentranskrip audio via Whisper.'));
      } finally {
        setIsTranscribing(false);
        if (micPendingSourceRef.current === 'whisper_mic') {
          setIsMicListening(false);
        }
      }
    },
    onTooShort: () => {
      toast.info(t('Rekaman terlalu singkat.'));
      setIsMicListening(false);
    },
    onError: (msg) => {
      toast.error(t(msg));
      setIsMicListening(false);
    },
  });

  const isInterviewerCapturing = isRecording && (activeSource === 'tab' || activeSource === 'peers');
  const isWhisperMicActive = isRecording && activeSource === 'mic';

  const handleToggleInterviewerCapture = async (source: 'tab' | 'peers') => {
    if (isRecording) {
      stopRecording();
      return;
    }
    const ok = await startRecording(source);
    if (ok) {
      toast.success(
        source === 'peers'
          ? t('Merekam suara Interviewer dari panggilan Anticeil... Klik Stop untuk langsung dijawab AI!')
          : t('Merekam audio Interviewer (tab meeting)... Klik Stop untuk langsung dijawab AI!'),
      );
    }
  };

  // Stream 2: Candidate Mic (Web Speech API with Whisper MediaRecorder seamless fallback)
  const startWhisperMicFallback = async () => {
    micPendingSourceRef.current = 'whisper_mic';
    const ok = await startRecording('mic');
    if (ok) {
      setIsMicListening(true);
      toast.success(t('Mikrofon aktif (Mode Whisper)... Klik Stop untuk transkrip.'));
    }
  };

  const toggleMicListening = () => {
    if (isMicListening) {
      if (isWhisperMicActive) {
        stopRecording();
      } else {
        try {
          recognitionRef.current?.stop();
        } catch {}
        setIsMicListening(false);
      }
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      void startWhisperMicFallback();
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = speechLang;

      micPendingSourceRef.current = 'speech_api';
      micBaseTextRef.current = questionInput.trim();
      micFinalTextRef.current = '';

      recognition.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const seg = String(event.results[i][0]?.transcript || '').trim();
          if (!seg) continue;
          if (event.results[i].isFinal) {
            micFinalTextRef.current = micFinalTextRef.current
              ? `${micFinalTextRef.current} ${seg}`
              : seg;
          } else {
            interim = interim ? `${interim} ${seg}` : seg;
          }
        }
        const parts = [micBaseTextRef.current, micFinalTextRef.current, interim].filter(Boolean);
        setQuestionInput(parts.join(' '));
      };

      recognition.onerror = (ev: any) => {
        setIsMicListening(false);
        const errType = String(ev?.error || '');
        // Automatic fallback to Whisper STT when browser Web Speech hits network/blocked error
        if (errType === 'network' || errType === 'service-not-allowed') {
          toast.info(t('Web Speech tidak tersedia di browser ini, beralih ke Whisper STT...'));
          void startWhisperMicFallback();
          return;
        }
        if (errType !== 'aborted') {
          toast.error(t('Mikrofon terhenti atau izin ditolak.'));
        }
      };

      recognition.onend = () => {
        setIsMicListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsMicListening(true);
      toast.success(t('Mikrofon aktif (Mode Kandidat)...'));
    } catch {
      void startWhisperMicFallback();
    }
  };

  const handleCvFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 512 * 1024) {
      toast.error(t('Ukuran file CV maksimal 512 KB (.txt / .md).'));
      return;
    }
    try {
      const text = await file.text();
      setCandidateBio(text.slice(0, 8000));
      toast.success(t('Konteks CV berhasil dimuat!'));
    } catch {
      toast.error(t('Gagal membaca file CV.'));
    }
  };

  const handleDeleteEntry = async (id: string) => {
    setQaList((prev) => prev.filter((item) => item.id !== id));
    await atlasVoiceApi.deleteInterviewEntry(id).catch(() => {});
  };

  const handleClearHistory = async () => {
    setQaList([]);
    try {
      localStorage.removeItem(`${QA_FALLBACK_STORAGE_KEY}_${channelId}`);
    } catch {}
    await atlasVoiceApi.clearInterviewHistory(channelId).catch(() => {});
  };

  const handleCopy = (item: AtlasInterviewEntry) => {
    navigator.clipboard.writeText(item.answer);
    setCopiedId(item.id);
    toast.success(t('Jawaban disalin!'));
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
  };

  return (
    <div className="w-full h-full flex flex-col bg-background text-foreground overflow-hidden select-none">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-card shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
            <Briefcase className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-foreground truncate">
                {t('Atlas Interview')}
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 shrink-0">
                {providerMeta.shortName} + Whisper
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {t('Dual-stream: Audio Call/Tab (Interviewer via Whisper) & Mic (Kandidat)')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <AtlasModelSelector config={aiConfig} onConfigChange={setAiConfig} capability="reasoning" />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsContextOpen((v) => !v)}
            className="h-7 text-xs gap-1.5 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>{t('Konteks CV')}</span>
            {isContextOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </Button>
          {qaList.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearHistory}
              className="h-7 text-xs text-muted-foreground hover:text-destructive gap-1 cursor-pointer"
              title={t('Reset')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Collapsible Candidate Context */}
      {isContextOpen && (
        <div className="px-4 py-3 border-b border-border bg-muted/30 space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-semibold text-muted-foreground">
              {t('Posisi / Role yang Dilamar')}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              className="hidden"
              onChange={handleCvFileImport}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="h-6 px-2 text-[11px] gap-1 text-primary cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span>{t('Impor CV (.txt/.md)')}</span>
            </Button>
          </div>
          <Input
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder={t('Contoh: Senior Fullstack Engineer')}
            className="h-8 text-xs bg-background"
          />
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">
              {t('Ringkasan CV / Skill Utama')}
            </label>
            <textarea
              rows={3}
              value={candidateBio}
              onChange={(e) => setCandidateBio(e.target.value)}
              placeholder={t('Contoh: 4 thn React/TS, Node.js, PostgreSQL, pernah scale 100k user...')}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-y min-h-[64px] max-h-36"
            />
          </div>
        </div>
      )}

      {/* Main Q&A Feed */}
      <ScrollArea className="flex-1 min-h-0 px-4 py-4">
        <div className="max-w-3xl mx-auto space-y-4">
          {isLoadingState && qaList.length === 0 ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t('Memuat riwayat sesi interview...')}</span>
            </div>
          ) : qaList.length === 0 ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-foreground">
                  {t('Siap Mendampingi Sesi Interview Anda')}
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {t('Klik "Tangkap Interviewer" untuk merekam suara dari tab Meet/Zoom via Whisper, atau gunakan Mikrofon / ketik pertanyaan di bawah:')}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 max-w-xl mx-auto text-left pt-2">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void handleGenerateAnswer(q, 'Interviewer')}
                    disabled={isGenerating}
                    className="p-3 rounded-xl bg-card hover:bg-muted/60 border border-border text-xs text-foreground transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <span>{t(q)}</span>
                    <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            qaList.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-border bg-card p-4 space-y-3 shadow-xs select-text"
              >
                <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary block mb-0.5">
                      {item.speaker === 'Interviewer'
                        ? t('Pertanyaan Interviewer')
                        : t('Catatan Kandidat')}
                    </span>
                    <p className="text-xs font-semibold text-foreground">{item.question}</p>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={isGenerating}
                      onClick={() => void handleGenerateAnswer(item.question, item.speaker)}
                      className="h-7 w-7 text-muted-foreground hover:text-primary cursor-pointer"
                      title={t('Buat Ulang Jawaban')}
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => handleCopy(item)}
                      className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer"
                      title={t('Salin Jawaban')}
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-success-text" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => void handleDeleteEntry(item.id)}
                      className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
                      title={t('Hapus')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="text-xs text-foreground/95 leading-relaxed">
                  <AiMarkdown content={item.answer} />
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Bottom Input + Dual-Stream Controls */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleGenerateAnswer(undefined, 'Interviewer');
        }}
        className="p-3 border-t border-border bg-card shrink-0"
      >
        <div className="max-w-3xl mx-auto flex flex-col gap-2">
          {isRecording && (
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-destructive animate-ping shrink-0" />
              <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-75"
                  style={{ width: `${Math.max(4, audioLevel)}%` }}
                />
              </div>
              <span className="text-[10px] font-mono text-muted-foreground tabular-nums w-8 text-right">
                {audioLevel}%
              </span>
            </div>
          )}

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setSpeechLang((l) => (l === 'id-ID' ? 'en-US' : 'id-ID'))}
              className="h-8 px-2.5 rounded-lg border border-border bg-background text-[11px] font-bold text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
              title={t('Ganti Bahasa Transkripsi')}
            >
              {speechLang === 'id-ID' ? 'ID' : 'EN'}
            </button>

            {/* Stream 1A: In-Call Direct Interviewer Audio (zero tab picker) */}
            {hasRemoteCallAudio && (
              <Button
                type="button"
                variant={isRecording && activeSource === 'peers' ? 'destructive' : 'outline'}
                size="sm"
                onClick={() => void handleToggleInterviewerCapture('peers')}
                disabled={isTranscribing || (isRecording && activeSource !== 'peers')}
                className={cn(
                  'h-8 px-2.5 text-xs font-semibold gap-1.5 shrink-0 cursor-pointer',
                  isRecording && activeSource === 'peers' && 'animate-pulse',
                )}
                title={t('Rekam langsung suara pewawancara yang sedang terhubung di panggilan suara ini')}
              >
                {isTranscribing && activeSource === 'peers' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isRecording && activeSource === 'peers' ? (
                  <Square className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Users className="w-3.5 h-3.5 text-accent-cyan-text" />
                )}
                <span>
                  {isRecording && activeSource === 'peers' ? t('Stop & Jawab') : t('Audio Call')}
                </span>
              </Button>
            )}

            {/* Stream 1B: External Meeting Tab Audio (Meet/Zoom) -> Whisper */}
            <Button
              type="button"
              variant={isRecording && activeSource === 'tab' ? 'destructive' : 'outline'}
              size="sm"
              onClick={() => void handleToggleInterviewerCapture('tab')}
              disabled={isTranscribing || (isRecording && activeSource !== 'tab')}
              className={cn(
                'h-8 px-2.5 text-xs font-semibold gap-1.5 shrink-0 cursor-pointer',
                isRecording && activeSource === 'tab' && 'animate-pulse',
              )}
              title={t('Tangkap audio tab Google Meet / Zoom / Call sebagai suara Interviewer')}
            >
              {isTranscribing && activeSource === 'tab' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isRecording && activeSource === 'tab' ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <MonitorSpeaker className="w-3.5 h-3.5" />
              )}
              <span>
                {isTranscribing
                  ? t('Transkrip...')
                  : isRecording && activeSource === 'tab'
                    ? t('Stop & Jawab')
                    : t('Tangkap Tab')}
              </span>
            </Button>

            {/* Stream 2: Candidate Mic */}
            <Button
              type="button"
              variant={isMicListening ? 'destructive' : 'outline'}
              size="sm"
              onClick={toggleMicListening}
              disabled={isTranscribing || isInterviewerCapturing}
              className={cn('h-8 px-2.5 text-xs gap-1.5 shrink-0 cursor-pointer', isMicListening && 'animate-pulse')}
              title={isMicListening ? t('Hentikan Mikrofon') : t('Mikrofon Kandidat')}
            >
              {isMicListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isMicListening ? t('Stop Mic') : t('Mic')}</span>
            </Button>
          </div>

          <div className="flex items-center gap-2 w-full">
            <Input
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder={
                isInterviewerCapturing
                  ? t('Merekam suara Interviewer... Klik "Stop & Jawab" setelah selesai.')
                  : isMicListening
                    ? t('Mendengarkan mikrofon Anda...')
                    : t('Ketik atau tempel pertanyaan interviewer...')
              }
              className="h-9 text-xs bg-background flex-1 min-w-0"
            />

            <Button
              type="submit"
              size="sm"
              disabled={!questionInput.trim() || isGenerating || isTranscribing}
              className="h-9 px-3.5 text-xs font-bold gap-1.5 cursor-pointer shrink-0"
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>{isGenerating ? t('Menjawab...') : t('Jawab')}</span>
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
