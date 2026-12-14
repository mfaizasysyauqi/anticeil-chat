import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Lock, Mic, Search, Square, Trash2, Volume2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import {
  copilotApi,
  type CopilotEntitlementStateDto,
  type VoiceProfileDto,
} from '@/shared/api/copilot/copilot-api';
import { resolveVoiceMeta } from '@/shared/contracts/copilot/resolve-voice-meta';

interface AtlasCopilotVoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  voices: VoiceProfileDto[];
  selectedVoiceId: string;
  planTier: string;
  state: CopilotEntitlementStateDto | null;
  onSelectVoiceId: (voiceId: string) => void;
  onStateUpdated: (next: CopilotEntitlementStateDto) => void;
}

export function AtlasCopilotVoiceDialog({
  open,
  onOpenChange,
  voices,
  selectedVoiceId,
  planTier,
  state,
  onSelectVoiceId,
  onStateUpdated,
}: AtlasCopilotVoiceDialogProps) {
  const { t } = useTranslation();
  const [voiceFilter, setVoiceFilter] = useState<'all' | 'free' | 'female' | 'male'>('all');
  const [voiceSearch, setVoiceSearch] = useState('');
  const [cloneName, setCloneName] = useState('');
  const [isCloningVoice, setIsCloningVoice] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudio, setRecordedAudio] = useState('');
  const [shareToCommunity, setShareToCommunity] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const consentText = t(
    'Saya menyetujui suara saya direkam dan digunakan di Anticeil, dan saya memahami bila saya membagikannya, suara ini dapat dipakai seluruh pengguna Atlas Copilot.',
  );

  const cloneSlotLimit =
    state?.customCloneMaxSlots ?? (planTier === 'royal' ? 2 : planTier === 'nectar' ? 1 : 0);

  const filteredDialogVoices = React.useMemo(() => {
    const q = voiceSearch.trim().toLowerCase();
    return voices.filter((v) => {
      const meta = resolveVoiceMeta(v);
      if (voiceFilter === 'free' && v.requiredTier !== 'free') return false;
      if (voiceFilter === 'female' && meta.gender !== 'female') return false;
      if (voiceFilter === 'male' && meta.gender !== 'male') return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        (v.description || '').toLowerCase().includes(q) ||
        meta.accent.toLowerCase().includes(q)
      );
    });
  }, [voices, voiceFilter, voiceSearch]);

  useEffect(() => {
    return () => {
      recorderRef.current?.stop();
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error(t('Browser ini tidak mendukung rekaman mikrofon.'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const supported = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      const mimeType = supported.find((type) => MediaRecorder.isTypeSupported(type)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') setRecordedAudio(reader.result);
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((track) => track.stop());
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      toast.error(t('Akses mikrofon ditolak.'));
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setIsRecording(false);
  };

  const handleAddCloneVoice = async () => {
    if (!cloneName.trim() || !recordedAudio) return;
    setIsCloningVoice(true);
    try {
      const res = await copilotApi.cloneVoice({
        name: cloneName.trim(),
        language: 'id',
        sampleText: consentText,
        recordedAudioBase64: recordedAudio,
        shareToCommunity,
      });
      onStateUpdated(res.state);
      onSelectVoiceId(res.id);
      setCloneName('');
      setRecordedAudio('');
      setShareToCommunity(false);
      toast.success(
        res.shared
          ? t('Suara Anda kini tersedia untuk komunitas Atlas Copilot.')
          : t('Profil suara kustom berhasil dibuat.'),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal membuat profil suara kustom.'));
    } finally {
      setIsCloningVoice(false);
    }
  };

  const handleDeleteCloneVoice = async (voiceId: string) => {
    try {
      const res = await copilotApi.deleteClonedVoice(voiceId);
      onStateUpdated(res.state);
      if (selectedVoiceId === voiceId) onSelectVoiceId('kokoro_af_heart');
      toast.success(t('Profil suara dihapus.'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menghapus profil suara.'));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="wide"
        overlayClassName="z-[220]"
        className="bg-card border-border text-foreground max-w-xl z-[220]"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Volume2 className="size-4 text-accent-cyan-text" />
            <span>{t('Pilih Template Suara Kokoro-82M')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Pilih karakter suara untuk Atlas Live Dub & Full Assist. Semua suara Kokoro gratis; biaya hanya dari durasi Dew, dan kloning suara kustom tersedia di tier Nectar & Royal.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1 flex-wrap">
              {(
                [
                  { id: 'all', label: 'Semua' },
                  { id: 'free', label: 'Gratis' },
                  { id: 'female', label: 'Cewe' },
                  { id: 'male', label: 'Cowo' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setVoiceFilter(tab.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-2xs font-medium border transition-colors cursor-pointer',
                    voiceFilter === tab.id
                      ? 'bg-accent-cyan/15 border-accent-cyan text-foreground font-semibold'
                      : 'bg-muted/30 border-border text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t(tab.label)}
                </button>
              ))}
            </div>

            <div className="relative sm:w-48">
              <Search className="size-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={voiceSearch}
                onChange={(e) => setVoiceSearch(e.target.value)}
                placeholder={t('Cari suara...')}
                className="h-8 pl-8 text-xs bg-background/70"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[50vh] overflow-y-auto pr-1 custom-scrollbar">
            {filteredDialogVoices.length === 0 ? (
              <div className="col-span-full py-8 text-center text-xs text-muted-foreground">
                {t('Tidak ada template suara yang cocok.')}
              </div>
            ) : (
              filteredDialogVoices.map((v) => {
                const active = selectedVoiceId === v.id;
                const meta = resolveVoiceMeta(v);
                return (
                  <div
                    key={v.id}
                    onClick={() => {
                      if (!v.unlocked) {
                        toast.info(
                          t('Butuh paket {{tier}} untuk membuka template suara ini.', {
                            tier: v.requiredTier.toUpperCase(),
                          }),
                        );
                        return;
                      }
                      onSelectVoiceId(v.id);
                      onOpenChange(false);
                    }}
                    className={cn(
                      'rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors',
                      active
                        ? 'bg-accent-cyan/10 border-accent-cyan cursor-pointer'
                        : v.unlocked
                          ? 'bg-background/60 border-border hover:bg-muted/40 hover:border-border/90 cursor-pointer'
                          : 'bg-background/30 border-border/60 opacity-75 cursor-not-allowed',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          {!v.unlocked && (
                            <Lock className="size-3.5 text-muted-foreground shrink-0" />
                          )}
                          <span className="text-xs font-semibold text-foreground leading-snug">
                            {v.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xss text-muted-foreground">
                          <span>{meta.gender === 'male' ? t('Cowo') : t('Cewe')}</span>
                          <span>•</span>
                          <span>{meta.accent}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-3xs label-caps',
                            v.requiredTier === 'free' &&
                              'border-accent-teal/40 text-accent-teal-text bg-accent-teal/10',
                          )}
                        >
                          {v.provider === 'custom_clone' ? 'Clone' : v.requiredTier}
                        </Badge>
                        {active && <CheckCircle2 className="size-3.5 text-accent-cyan-text" />}
                        {v.provider === 'custom_clone' &&
                          v.ownerUserId === state?.wallet?.userId && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteCloneVoice(v.id);
                              }}
                              className="p-0.5 text-muted-foreground hover:text-destructive cursor-pointer"
                              title={t('Hapus clone')}
                            >
                              <Trash2 className="size-3" />
                            </button>
                          )}
                      </div>
                    </div>

                    {v.description && (
                      <p className="text-2xs text-muted-foreground leading-snug">
                        {v.description}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {cloneSlotLimit > 0 && (state?.customCloneUsedSlots || 0) < cloneSlotLimit && (
            <div className="pt-2 border-t border-border/60 space-y-1.5">
              <div className="flex items-center justify-between text-2xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {t('Buat Custom Voice Clone (Nectar & Royal)')}
                </span>
                <span>
                  {t('{{used}}/{{max}} Custom Clone aktif', {
                    used: state?.customCloneUsedSlots || 0,
                    max: cloneSlotLimit,
                  })}
                </span>
              </div>
              <p className="text-2xs text-muted-foreground leading-relaxed">{consentText}</p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Input
                  value={cloneName}
                  onChange={(e) => setCloneName(e.target.value)}
                  placeholder={t('Nama suara custom clone...')}
                  className="h-8 text-xs bg-background/70 flex-1 min-w-[140px]"
                />
                <Button
                  type="button"
                  size="sm"
                  variant={isRecording ? 'destructive' : 'outline'}
                  onClick={isRecording ? stopRecording : startRecording}
                  className="h-8 text-xs shrink-0 cursor-pointer"
                >
                  {isRecording ? <Square className="size-3" /> : <Mic className="size-3" />}
                  {isRecording ? t('Stop') : t('Rekam')}
                </Button>
                {recordedAudio && (
                  <audio controls src={recordedAudio} className="h-8 max-w-[200px]" />
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={handleAddCloneVoice}
                  disabled={isCloningVoice || !cloneName.trim() || !recordedAudio}
                  className="h-8 text-xs bg-accent-teal text-accent-teal-foreground hover:bg-accent-teal/90 shrink-0 cursor-pointer"
                >
                  {isCloningVoice ? <Loader2 className="size-3 animate-spin" /> : t('+ Clone')}
                </Button>
              </div>
              <label className="flex items-start gap-2 text-2xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareToCommunity}
                  onChange={(e) => setShareToCommunity(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  {t('Bagikan suara ini ke komunitas: semua pengguna Atlas Copilot dapat memakainya dan suara disimpan permanen. Bila tidak aktif, suara dihapus 90 hari setelah paket Nectar/Royal berakhir.')}
                </span>
              </label>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
