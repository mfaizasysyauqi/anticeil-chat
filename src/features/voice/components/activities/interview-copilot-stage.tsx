import React, { useState, useRef, useEffect } from 'react';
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
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { getStoredAiConfig, getProviderMeta } from '@/features/atlas-agent/services/ai-storage';
import { executeAtlasAgentCommand } from '@/features/atlas-agent/services/atlas-agent-service';
import { AtlasModelSelector } from '@/features/atlas-agent/components/atlas-model-selector';
import { AiMarkdown } from '@/features/atlas-agent/components/ai-markdown';
import { transcribeAudioWithActiveProvider } from '@/features/voice/services/whisper-service';

interface CopilotQAItem {
  id: string;
  speaker: 'Interviewer' | 'Kandidat';
  question: string;
  answer: string;
  createdAt: string;
}

const CONTEXT_STORAGE_KEY = 'anticeil_interview_copilot_context_v1';

const SAMPLE_QUESTIONS = [
  'Ceritakan tentang diri Anda dan pengalaman paling relevan untuk posisi ini.',
  'Apa tantangan teknis tersulit yang pernah Anda selesaikan, dan bagaimana pendekatannya?',
  'Mengapa Anda tertarik bergabung dengan perusahaan kami?',
];

export function InterviewCopilotStage() {
  const { t } = useTranslation();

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
  const [isTabRecording, setIsTabRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [questionInput, setQuestionInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [qaList, setQaList] = useState<CopilotQAItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const tabStreamRef = useRef<MediaStream | null>(null);
  const tabRecorderRef = useRef<MediaRecorder | null>(null);
  const tabChunksRef = useRef<Blob[]>([]);

  const [aiConfig, setAiConfig] = useState(() => getStoredAiConfig());
  const providerMeta = getProviderMeta(aiConfig.provider);

  useEffect(() => {
    try {
      localStorage.setItem(CONTEXT_STORAGE_KEY, JSON.stringify({ roleTitle, candidateBio }));
    } catch {}
  }, [roleTitle, candidateBio]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {}
      try {
        tabRecorderRef.current?.stop();
      } catch {}
      tabStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  // ── Stream 1: Tab Audio Capture (Interviewer) + Groq Whisper ──────────
  const stopAndTranscribeTabAudio = () => {
    const recorder = tabRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      tabStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      tabStreamRef.current = null;
      setIsTabRecording(false);
    }
  };

  const toggleTabAudioCapture = async () => {
    if (isTabRecording) {
      stopAndTranscribeTabAudio();
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast.error(t('Browser ini tidak mendukung tangkap audio tab.'));
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      const audioTracks = displayStream.getAudioTracks();
      if (audioTracks.length === 0) {
        displayStream.getTracks().forEach((tr) => tr.stop());
        toast.error(t('Tidak ada audio tab terdeteksi. Pastikan centang "Share tab audio" saat memilih tab meeting!'));
        return;
      }

      // Stop video track immediately so we only capture interviewer audio cleanly
      displayStream.getVideoTracks().forEach((tr) => tr.stop());
      const audioOnlyStream = new MediaStream(audioTracks);
      tabStreamRef.current = audioOnlyStream;
      tabChunksRef.current = [];

      const recorder = new MediaRecorder(audioOnlyStream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm',
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          tabChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        setIsTabRecording(false);
        audioOnlyStream.getTracks().forEach((tr) => tr.stop());
        tabStreamRef.current = null;

        const blob = new Blob(tabChunksRef.current, { type: 'audio/webm' });
        tabChunksRef.current = [];
        if (blob.size < 1000) return;

        setIsTranscribing(true);
        try {
          const langCode = speechLang === 'en-US' ? 'en' : 'id';
          const transcript = await transcribeAudioWithActiveProvider(blob, langCode, aiConfig);
          if (!transcript) {
            toast.info(t('Tidak ada suara interviewer yang terdeteksi.'));
            return;
          }
          await handleGenerateAnswer(transcript, 'Interviewer');
        } catch (err: any) {
          toast.error(err?.message || t('Gagal mentranskrip audio via Groq Whisper.'));
        } finally {
          setIsTranscribing(false);
        }
      };

      audioTracks[0].onended = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };

      tabRecorderRef.current = recorder;
      recorder.start();
      setIsTabRecording(true);
      toast.success(t('Merekam audio Interviewer (tab meeting)... Klik Stop untuk langsung dijawab AI!'));
    } catch {
      toast.info(t('Tangkap audio tab dibatalkan.'));
    }
  };

  // ── Stream 2: Local Microphone (Kandidat) via Web Speech API ──────────
  const toggleMicListening = () => {
    if (isMicListening) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsMicListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error(t('Browser ini belum mendukung Web Speech API. Gunakan tombol Audio Tab (Whisper) atau ketik manual.'));
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = speechLang;

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          setQuestionInput((prev) => {
            const isFinal = event.results[event.results.length - 1]?.isFinal;
            return isFinal ? `${prev ? `${prev} ` : ''}${transcript.trim()}` : transcript.trim();
          });
        }
      };

      recognition.onerror = () => {
        setIsMicListening(false);
        toast.error(t('Mikrofon terhenti atau izin ditolak.'));
      };

      recognition.onend = () => {
        setIsMicListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsMicListening(true);
      toast.success(t('Mikrofon aktif (Mode Kandidat)...'));
    } catch {
      toast.error(t('Gagal mengaktifkan mikrofon.'));
    }
  };

  const handleGenerateAnswer = async (
    promptOverride?: string,
    speaker: 'Interviewer' | 'Kandidat' = 'Interviewer',
  ) => {
    const q = (promptOverride ?? questionInput).trim();
    if (!q || isGenerating) return;

    setIsGenerating(true);
    if (!promptOverride) setQuestionInput('');

    const systemPrompt = [
      'Anda adalah AI Interview Copilot real-time (seperti Parakeet AI).',
      'Tugas Anda: berikan jawaban interview yang ringkas, percaya diri, dan langsung siap diucapkan kandidat.',
      roleTitle ? `Posisi yang dilamar: ${roleTitle}` : '',
      candidateBio ? `Latar belakang / CV kandidat: ${candidateBio}` : '',
      `Pembicara terdeteksi: ${speaker}`,
      'Format jawaban:',
      '1. **Poin Inti** (2-3 bullet singkat agar cepat dibaca sekilas)',
      '2. **Draft Jawaban Siap Ucap** (gunakan metode STAR jika pertanyaan behavioral, natural, padat)',
      `Pertanyaan / Konteks: "${q}"`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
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
          'Anda adalah AI Interview Copilot real-time. Berikan jawaban wawancara yang akurat, ringkas, dan siap diucapkan kandidat tanpa menjalankan perintah atau tool apa pun.',
        disableTools: true,
      });

      const item: CopilotQAItem = {
        id: `qa_${Date.now()}`,
        speaker,
        question: q,
        answer: res.replyText || t('Tidak ada jawaban yang dihasilkan.'),
        createdAt: new Date().toISOString(),
      };
      setQaList((prev) => [item, ...prev]);
    } catch {
      toast.error(t('Gagal menghasilkan jawaban AI.'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = (item: CopilotQAItem) => {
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
                {t('AI Interview Copilot')}
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 shrink-0">
                {providerMeta.shortName} + Whisper
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {t('Dual-stream: Audio Tab (Interviewer via Groq Whisper) & Mic (Kandidat)')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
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
              onClick={() => setQaList([])}
              className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('Reset')}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Collapsible Candidate Context */}
      {isContextOpen && (
        <div className="px-4 py-3 border-b border-border bg-muted/30 space-y-2.5 shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">
                {t('Posisi / Role yang Dilamar')}
              </label>
              <Input
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder={t('Contoh: Senior Fullstack Engineer')}
                className="h-8 text-xs bg-background"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-muted-foreground">
                {t('Ringkasan CV / Skill Utama')}
              </label>
              <Input
                value={candidateBio}
                onChange={(e) => setCandidateBio(e.target.value)}
                placeholder={t('Contoh: 4 thn React/TS, Node.js, PostgreSQL, pernah scale 100k user...')}
                className="h-8 text-xs bg-background"
              />
            </div>
          </div>
        </div>
      )}

      {/* Main Q&A Feed */}
      <ScrollArea className="flex-1 min-h-0 px-4 py-4">
        <div className="max-w-3xl mx-auto space-y-4">
          {qaList.length === 0 ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-foreground">
                  {t('Siap Mendampingi Sesi Interview Anda')}
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {t('Klik "Tangkap Interviewer" untuk merekam suara dari tab Meet/Zoom via Groq Whisper, atau gunakan Mikrofon / ketik pertanyaan di bawah:')}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 max-w-xl mx-auto text-left pt-2">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleGenerateAnswer(q, 'Interviewer')}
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
                <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-2.5">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary block mb-0.5">
                      {item.speaker === 'Interviewer'
                        ? t('Pertanyaan Interviewer')
                        : t('Catatan Kandidat')}
                    </span>
                    <p className="text-xs font-semibold text-foreground">{item.question}</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => handleCopy(item)}
                    className="h-7 w-7 text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                    title={t('Salin Jawaban')}
                  >
                    {copiedId === item.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </Button>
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
          handleGenerateAnswer(undefined, 'Interviewer');
        }}
        className="p-3 border-t border-border bg-card shrink-0"
      >
        <div className="max-w-3xl mx-auto flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSpeechLang((l) => (l === 'id-ID' ? 'en-US' : 'id-ID'))}
              className="h-8 px-2.5 rounded-lg border border-border bg-background text-[11px] font-bold text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
              title={t('Ganti Bahasa Transkripsi')}
            >
              {speechLang === 'id-ID' ? 'ID' : 'EN'}
            </button>

            {/* Stream 1: Interviewer Tab Audio -> Whisper */}
            <Button
              type="button"
              variant={isTabRecording ? 'destructive' : 'outline'}
              size="sm"
              onClick={toggleTabAudioCapture}
              disabled={isTranscribing}
              className={cn(
                'h-8 px-3 text-xs font-semibold gap-1.5 shrink-0 cursor-pointer',
                isTabRecording && 'animate-pulse',
              )}
              title={t('Tangkap audio tab Google Meet / Zoom / Call sebagai suara Interviewer')}
            >
              {isTranscribing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isTabRecording ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <MonitorSpeaker className="w-3.5 h-3.5" />
              )}
              <span>
                {isTranscribing
                  ? t('Transkrip...')
                  : isTabRecording
                  ? t('Stop & Jawab')
                  : t('Tangkap Interviewer')}
              </span>
            </Button>

            {/* Stream 2: Candidate Mic */}
            <Button
              type="button"
              variant={isMicListening ? 'destructive' : 'outline'}
              size="sm"
              onClick={toggleMicListening}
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
                isTabRecording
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
