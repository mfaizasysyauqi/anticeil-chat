import React, { useState } from 'react';
import { CheckCircle2, Lock, Search, Volume2 } from 'lucide-react';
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
import { type VoiceProfileDto } from '@/shared/api/copilot/copilot-api';
import { resolveVoiceMeta } from '@/shared/contracts/copilot/resolve-voice-meta';

interface InterviewCopilotVoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  voices: VoiceProfileDto[];
  selectedVoiceId: string;
  onSelectVoiceId: (voiceId: string) => void;
}

export function InterviewCopilotVoiceDialog({
  open,
  onOpenChange,
  voices,
  selectedVoiceId,
  onSelectVoiceId,
}: InterviewCopilotVoiceDialogProps) {
  const { t } = useTranslation();
  const [voiceFilter, setVoiceFilter] = useState<'all' | 'free' | 'female' | 'male'>('all');
  const [voiceSearch, setVoiceSearch] = useState('');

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
            {t(
              'Pilih karakter suara untuk Atlas Live Dub & Full Assist. Semua suara Kokoro gratis; biaya hanya dari durasi Dew.',
            )}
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
                          {v.requiredTier}
                        </Badge>
                        {active && <CheckCircle2 className="size-3.5 text-accent-cyan-text" />}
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
        </div>
      </DialogContent>
    </Dialog>
  );
}
