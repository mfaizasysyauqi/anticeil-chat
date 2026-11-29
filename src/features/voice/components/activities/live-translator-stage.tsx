import React, { useState, useRef, useEffect } from 'react';
import {
  Languages,
  Mic,
  Square,
  Volume2,
  VolumeX,
  Send,
  Copy,
  Check,
  RotateCcw,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { getStoredAiConfig, getProviderMeta } from '@/features/atlas-agent/services/ai-storage';
import { executeAtlasAgentCommand } from '@/features/atlas-agent/services/atlas-agent-service';
import { AtlasModelSelector } from '@/features/atlas-agent/components/atlas-model-selector';
import { transcribeAudioWithActiveProvider } from '@/features/voice/services/whisper-service';
import {
  type TtsEngine,
  getStoredElevenLabsKey,
  saveStoredElevenLabsKey,
  speakWithTtsEngine,
  stopTtsPlayback,
} from '@/features/voice/services/tts-service';

interface TranslationItem {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceLang: string;
  targetLang: string;
  createdAt: string;
}

const LANGUAGES = [
  { code: 'id', bcp47: 'id-ID', label: 'Bahasa Indonesia' },
  { code: 'en', bcp47: 'en-US', label: 'English' },
  { code: 'ja', bcp47: 'ja-JP', label: 'Japanese (日本語)' },
  { code: 'ko', bcp47: 'ko-KR', label: 'Korean (한국어)' },
  { code: 'zh', bcp47: 'zh-CN', label: 'Mandarin (中文)' },
  { code: 'ar', bcp47: 'ar-SA', label: 'Arabic (العربية)' },
  { code: 'es', bcp47: 'es-ES', label: 'Spanish (Español)' },
  { code: 'fr', bcp47: 'fr-FR', label: 'French (Français)' },
  { code: 'de', bcp47: 'de-DE', label: 'German (Deutsch)' },
] as const;

export function LiveTranslatorStage() {
  const { t } = useTranslation();

  const [sourceLang, setSourceLang] = useState<string>('id');
  const [targetLang, setTargetLang] = useState<string>('en');
  const [autoDubEnabled, setAutoDubEnabled] = useState(true);
  const [textInput, setTextInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [history, setHistory] = useState<TranslationItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [aiConfig, setAiConfig] = useState(() => getStoredAiConfig());
  const providerMeta = getProviderMeta(aiConfig.provider);
  const [ttsEngine, setTtsEngine] = useState<TtsEngine>('browser');
  const [elevenLabsKey, setElevenLabsKey] = useState(() => getStoredElevenLabsKey());

  useEffect(() => {
    return () => {
      try {
        recorderRef.current?.stop();
      } catch {}
      micStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      stopTtsPlayback();
    };
  }, []);

  const speakText = async (text: string, langCode: string) => {
    if (!text.trim()) return;
    const langMeta = LANGUAGES.find((l) => l.code === langCode);
    try {
      await speakWithTtsEngine({
        text,
        bcp47Lang: langMeta?.bcp47 || langCode,
        engine: ttsEngine,
        elevenLabsKey,
        openAiKey: aiConfig.provider === 'openai' ? aiConfig.apiKey : undefined,
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memutar suara dubbing.'));
    }
  };

  const translateAndDub = async (inputText: string) => {
    const clean = inputText.trim();
    if (!clean) return;

    const srcMeta = LANGUAGES.find((l) => l.code === sourceLang);
    const tgtMeta = LANGUAGES.find((l) => l.code === targetLang);

    setIsProcessing(true);
    try {
      const prompt = [
        `Translate the following spoken text from ${srcMeta?.label || sourceLang} to ${tgtMeta?.label || targetLang}.`,
        'Return ONLY the natural translated sentence ready to be spoken aloud. Do not add quotes, notes, or explanations.',
        `Text: ${clean}`,
      ].join('\n');

      const res = await executeAtlasAgentCommand({
        messages: [
          {
            id: `tr_${Date.now()}`,
            role: 'user',
            content: prompt,
            createdAt: new Date().toISOString(),
          },
        ],
        context: { colonies: [], channels: [], friends: [], apps: [] },
        config: aiConfig,
        systemPromptOverride:
          'You are a real-time speech translator. Output ONLY the natural translated text ready to be spoken aloud, with no quotes, notes, or explanations.',
        disableTools: true,
      });

      const translated = (res.replyText || '').trim();
      if (!translated) return;

      const entry: TranslationItem = {
        id: `dub_${Date.now()}`,
        sourceText: clean,
        translatedText: translated,
        sourceLang,
        targetLang,
        createdAt: new Date().toISOString(),
      };
      setHistory((prev) => [entry, ...prev]);

      if (autoDubEnabled) {
        speakText(translated, targetLang);
      }
    } catch {
      toast.error(t('Gagal menerjemahkan suara.'));
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleMicRecording = async () => {
    if (isRecording) {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error(t('Browser ini tidak mendukung akses mikrofon.'));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm',
      });

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        setIsRecording(false);
        stream.getTracks().forEach((tr) => tr.stop());
        micStreamRef.current = null;

        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        chunksRef.current = [];
        if (blob.size < 1000) return;

        setIsProcessing(true);
        try {
          const transcript = await transcribeAudioWithActiveProvider(blob, sourceLang, aiConfig);
          if (!transcript) {
            toast.info(t('Suara tidak terdengar jelas. Coba ulangi.'));
            setIsProcessing(false);
            return;
          }
          await translateAndDub(transcript);
        } catch (err: any) {
          toast.error(err?.message || t('Gagal mentranskrip suara via Whisper.'));
          setIsProcessing(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      toast.success(t('Merekam suara Anda... Klik Stop untuk langsung translate & dub!'));
    } catch {
      toast.error(t('Izin mikrofon ditolak.'));
    }
  };

  const handleCopy = (item: TranslationItem) => {
    navigator.clipboard.writeText(item.translatedText);
    setCopiedId(item.id);
    toast.success(t('Terjemahan disalin!'));
    setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
  };

  return (
    <div className="w-full h-full flex flex-col bg-background text-foreground overflow-hidden select-none">
      {/* Top Bar */}
      <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-2 bg-card shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Languages className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-foreground truncate">
                {t('AI Live Translator & Auto-Dub')}
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                {providerMeta.shortName} + Whisper
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground truncate">
              {t('Bicara bahasa lokal → otomatis terjemah & dubbing suara ke bahasa target')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <AtlasModelSelector config={aiConfig} onConfigChange={setAiConfig} capability="fast" />
          <Button
            type="button"
            variant={autoDubEnabled ? 'default' : 'outline'}
            size="sm"
            onClick={() => setAutoDubEnabled((v) => !v)}
            className="h-7 text-xs gap-1.5 cursor-pointer"
          >
            {autoDubEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{autoDubEnabled ? t('Auto-Dub ON') : t('Auto-Dub OFF')}</span>
          </Button>
          {history.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setHistory([])}
              className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Language Pair & TTS Engine Selector Bar */}
      <div className="px-4 py-2.5 border-b border-border bg-muted/30 space-y-2 shrink-0">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Select value={sourceLang} onValueChange={setSourceLang}>
            <SelectTrigger className="w-full min-w-0 h-8 text-xs bg-background border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.code} value={l.code} className="text-xs">
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <ArrowRight className="w-4 h-4 text-muted-foreground shrink-0" />

          <Select value={targetLang} onValueChange={setTargetLang}>
            <SelectTrigger className="w-full min-w-0 h-8 text-xs bg-background border-border">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.code} value={l.code} className="text-xs">
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Select value={ttsEngine} onValueChange={(v) => setTtsEngine(v as TtsEngine)}>
            <SelectTrigger className="h-7 flex-1 min-w-[175px] text-[11px] bg-background border-border">
              <Volume2 className="w-3 h-3 mr-1 text-emerald-400 shrink-0" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="browser" className="text-xs">
                Browser Voice (Microsoft / Google OS)
              </SelectItem>
              <SelectItem value="openai" className="text-xs">
                OpenAI TTS (tts-1 · Natural)
              </SelectItem>
              <SelectItem value="elevenlabs" className="text-xs">
                ElevenLabs (Multilingual v2)
              </SelectItem>
            </SelectContent>
          </Select>

          {ttsEngine === 'elevenlabs' && (
            <Input
              type="password"
              value={elevenLabsKey}
              onChange={(e) => {
                setElevenLabsKey(e.target.value);
                saveStoredElevenLabsKey(e.target.value);
              }}
              placeholder="ElevenLabs API Key..."
              className="h-7 flex-1 min-w-[150px] text-[11px] font-mono bg-background"
            />
          )}
        </div>
      </div>

      {/* Translation Feed */}
      <ScrollArea className="flex-1 min-h-0 px-4 py-4">
        <div className="max-w-3xl mx-auto space-y-3">
          {history.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mx-auto">
                <Languages className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-foreground">
                  {t('Siap Menerjemahkan & Dubbing Suara Anda')}
                </h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  {t('Pilih bahasa asal dan bahasa tujuan di atas, lalu tekan tombol Mikrofon untuk bicara atau ketik kalimat di bawah.')}
                </p>
              </div>
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-border bg-card p-4 space-y-2.5 shadow-xs select-text"
              >
                <div className="text-[11px] text-muted-foreground">
                  <span className="uppercase font-bold mr-1.5">{item.sourceLang}:</span>
                  {item.sourceText}
                </div>
                <div className="flex items-start justify-between gap-3 pt-1 border-t border-border/50">
                  <p className="text-sm font-semibold text-foreground leading-relaxed">
                    {item.translatedText}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => speakText(item.translatedText, item.targetLang)}
                      className="h-7 w-7 text-primary hover:bg-primary/10 cursor-pointer"
                      title={t('Putar Suara Dubbing')}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => handleCopy(item)}
                      className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer"
                      title={t('Salin Terjemahan')}
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Bottom Mic + Text Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const val = textInput;
          setTextInput('');
          translateAndDub(val);
        }}
        className="p-3 border-t border-border bg-card shrink-0"
      >
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          <Button
            type="button"
            variant={isRecording ? 'destructive' : 'default'}
            size="sm"
            onClick={toggleMicRecording}
            disabled={isProcessing}
            className={cn('h-9 px-3.5 text-xs font-bold gap-1.5 shrink-0 cursor-pointer', isRecording && 'animate-pulse')}
          >
            {isProcessing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isRecording ? (
              <Square className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Mic className="w-3.5 h-3.5" />
            )}
            <span>
              {isProcessing
                ? t('Memproses...')
                : isRecording
                ? t('Stop & Dub')
                : t('Bicara')}
            </span>
          </Button>

          <Input
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={t('Atau ketik kalimat untuk langsung diterjemahkan & di-dub...')}
            className="h-9 text-xs bg-background flex-1 min-w-0"
          />

          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={!textInput.trim() || isProcessing}
            className="h-9 px-3.5 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('Terjemah')}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
