import React, { useState, useRef, useEffect } from 'react';
import {
  Briefcase,
  Mic,
  MicOff,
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
import { AiMarkdown } from '@/features/atlas-agent/components/ai-markdown';

interface CopilotQAItem {
  id: string;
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
  const [isListening, setIsListening] = useState(false);
  const [questionInput, setQuestionInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [qaList, setQaList] = useState<CopilotQAItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);

  const aiConfig = getStoredAiConfig();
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
    };
  }, []);

  const toggleListening = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error(t('Browser ini belum mendukung Web Speech API. Ketik pertanyaan secara manual.'));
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
        setIsListening(false);
        toast.error(t('Mikrofon terhenti atau izin ditolak.'));
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
      toast.success(t('Mendengarkan pertanyaan interviewer...'));
    } catch {
      toast.error(t('Gagal mengaktifkan mikrofon.'));
    }
  };

  const handleGenerateAnswer = async (promptOverride?: string) => {
    const q = (promptOverride ?? questionInput).trim();
    if (!q || isGenerating) return;

    setIsGenerating(true);
    if (!promptOverride) setQuestionInput('');

    const systemPrompt = [
      'Anda adalah AI Interview Copilot real-time (seperti Parakeet AI).',
      'Tugas Anda: berikan jawaban interview yang ringkas, percaya diri, dan langsung siap diucapkan kandidat.',
      roleTitle ? `Posisi yang dilamar: ${roleTitle}` : '',
      candidateBio ? `Latar belakang / CV kandidat: ${candidateBio}` : '',
      'Format jawaban:',
      '1. **Poin Inti** (2-3 bullet singkat agar cepat dibaca sekilas)',
      '2. **Draft Jawaban Siap Ucap** (gunakan metode STAR jika pertanyaan behavioral, natural, padat)',
      `Pertanyaan Interviewer: "${q}"`,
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
      });

      const item: CopilotQAItem = {
        id: `qa_${Date.now()}`,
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
                {providerMeta.shortName}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {t('Transkrip pertanyaan live & saran jawaban instan berbasis konteks CV')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsContextOpen((v) => !v)}
            className="h-8 text-xs gap-1.5 cursor-pointer"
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
                  {t('Klik tombol Mikrofon untuk menangkap pertanyaan secara live, ketik pertanyaan di bawah, atau coba contoh pertanyaan berikut:')}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 max-w-xl mx-auto text-left pt-2">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleGenerateAnswer(q)}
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
                      {t('Pertanyaan Interviewer')}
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

      {/* Bottom Input + Mic Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleGenerateAnswer();
        }}
        className="p-3 border-t border-border bg-card shrink-0"
      >
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSpeechLang((l) => (l === 'id-ID' ? 'en-US' : 'id-ID'))}
            className="h-9 px-2.5 rounded-lg border border-border bg-background text-[11px] font-bold text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
            title={t('Ganti Bahasa Pengenalan Suara')}
          >
            {speechLang === 'id-ID' ? 'ID' : 'EN'}
          </button>

          <Button
            type="button"
            variant={isListening ? 'destructive' : 'outline'}
            size="icon"
            onClick={toggleListening}
            className={cn('h-9 w-9 shrink-0 cursor-pointer', isListening && 'animate-pulse')}
            title={isListening ? t('Hentikan Mikrofon') : t('Dengarkan Pertanyaan Live')}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </Button>

          <Input
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder={
              isListening
                ? t('Mendengarkan suara... (edit atau tekan Enter untuk jawab)')
                : t('Ketik atau tempel pertanyaan interviewer...')
            }
            className="h-9 text-xs bg-background flex-1"
          />

          <Button
            type="submit"
            size="sm"
            disabled={!questionInput.trim() || isGenerating}
            className="h-9 px-4 text-xs font-bold gap-1.5 cursor-pointer shrink-0"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>{isGenerating ? t('Menjawab...') : t('Jawab')}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
