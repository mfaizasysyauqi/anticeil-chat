import { useMemo, useState } from 'react';
import { AudioLines, Check, CheckCircle2, Lock, Search, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { cn } from '@/shared/utils/index';
import { type VoiceProfileDto } from '@/shared/api/copilot/copilot-api';
import { resolveVoiceMeta } from '@/shared/contracts/copilot/resolve-voice-meta';
import type { CopilotPlanTier } from '@/shared/contracts/copilot/index';
import { useAtlasVoiceLibrary } from '@/shared/hooks/atlas/use-atlas-voice-library';
import { atlasVoicePreference } from '@/shared/utils/atlas/atlas-voice-preference';
import { voiceLanguages } from '@/shared/utils/atlas/voice-languages';
import { DEFAULT_FALLBACK_VOICES } from '@/shared/ui/copilot-launcher/interview-copilot-voice-utils';

const PLAN_LABELS: Record<CopilotPlanTier, string> = {
  free: 'Gratis',
  pollen: 'Pollen',
  nectar: 'Nectar',
  royal: 'Royal',
};

export function AtlasVoicePanel() {
  const { t } = useTranslation();
  const { state, isLoading, reload } = useAtlasVoiceLibrary();

  const [query, setQuery] = useState('');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(
    () => atlasVoicePreference.read() ?? '',
  );
  const [languageFilter, setLanguageFilter] = useState('all');

  const planTier = state?.wallet?.planTier ?? 'free';
  const voices = state?.voices && state.voices.length > 0 ? state.voices : DEFAULT_FALLBACK_VOICES;
  const selectedVoice = voices.find((voice) => voice.id === selectedVoiceId) ?? voices[0] ?? null;
  const selectedMeta = selectedVoice ? resolveVoiceMeta(selectedVoice) : null;

  const availableLanguages = useMemo(
    () => Array.from(new Set(voices.map((voice) => (voice.language || 'en').toLowerCase()))).sort(),
    [voices],
  );

  const visibleVoices = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return voices.filter((voice) => {
      if (languageFilter !== 'all' && (voice.language || 'en').toLowerCase() !== languageFilter) {
        return false;
      }
      if (!normalized) return true;

      const meta = resolveVoiceMeta(voice);
      return (
        voice.name.toLowerCase().includes(normalized) ||
        (voice.description || '').toLowerCase().includes(normalized) ||
        meta.accent.toLowerCase().includes(normalized)
      );
    });
  }, [voices, query, languageFilter]);

  const handleSelectVoice = (voice: VoiceProfileDto) => {
    if (!voice.unlocked) {
      toast.info(
        t('Butuh paket {{tier}} untuk memakai suara ini.', {
          tier: voice.requiredTier.toUpperCase(),
        }),
      );
      return;
    }
    setSelectedVoiceId(voice.id);
    atlasVoicePreference.write(voice.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">{t('Suara Atlas')}</h2>
          <p className="text-xs text-muted-foreground">
            {t(
              'Kelola suara Kokoro-82M untuk Interview Copilot, Live Dub, dan Full Assist. Pilihan dipakai untuk sesi berikutnya.',
            )}
          </p>
        </div>
        <Badge variant="outline" className="label-caps shrink-0 text-3xs">
          {t(PLAN_LABELS[planTier])}
        </Badge>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-accent-cyan/40 bg-accent-cyan/5 px-3.5 py-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-accent-cyan/30 bg-accent-cyan/10 text-accent-cyan-text">
          <AudioLines className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-2xs font-medium text-muted-foreground">{t('Suara aktif')}</p>
          <p className="truncate text-xs font-semibold text-foreground">
            {selectedVoice ? selectedVoice.name : t('Belum ada suara')}
          </p>
        </div>
        {selectedMeta && (
          <span className="shrink-0 text-2xs text-muted-foreground">
            {selectedMeta.accent} · {selectedMeta.gender === 'male' ? t('Cowo') : t('Cewe')}
          </span>
        )}
        <CheckCircle2 className="size-4 shrink-0 text-accent-cyan-text" />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Cari nama suara atau aksen...')}
            aria-label={t('Cari suara')}
            className="h-9 bg-muted/40 pl-8 text-xs"
          />
        </div>
        {availableLanguages.length > 1 && (
          <Select value={languageFilter} onValueChange={setLanguageFilter}>
            <SelectTrigger className="h-9 w-full rounded-full text-2xs sm:w-[160px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              <SelectItem value="all" className="text-xs">
                {t('Semua bahasa')}
              </SelectItem>
              {availableLanguages.map((code) => (
                <SelectItem key={code} value={code} className="text-xs">
                  {voiceLanguages.label(code)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {isLoading && !state ? (
        <div className="space-y-2" aria-hidden>
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="h-[58px] animate-pulse rounded-xl border border-border bg-muted/30"
            />
          ))}
        </div>
      ) : !state ? (
        <div className="flex items-center gap-2 rounded-xl border border-border bg-muted/20 px-3.5 py-3 text-xs text-muted-foreground">
          <TriangleAlert className="size-4 shrink-0 text-warning-text" />
          <span className="flex-1">{t('Gagal memuat suara dari server.')}</span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => {
              reload().catch(() => undefined);
            }}
          >
            {t('Coba lagi')}
          </Button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {visibleVoices.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border/70 px-3 py-2.5 text-2xs text-muted-foreground">
              {t('Tidak ada suara yang cocok.')}
            </p>
          ) : (
            visibleVoices.map((voice) => (
              <AtlasVoiceRow
                key={voice.id}
                voice={voice}
                isSelected={selectedVoice?.id === voice.id}
                onSelect={() => handleSelectVoice(voice)}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function AtlasVoiceRow({
  voice,
  isSelected,
  onSelect,
}: {
  voice: VoiceProfileDto;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const meta = resolveVoiceMeta(voice);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      className={cn(
        'group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        isSelected
          ? 'border-accent-cyan/60 bg-accent-cyan/5'
          : 'border-border bg-card/50 hover:bg-muted/30',
      )}
    >
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-lg border',
          isSelected
            ? 'border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan-text'
            : 'border-border bg-muted/40 text-muted-foreground',
        )}
      >
        <AudioLines className="size-4" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          {!voice.unlocked && <Lock className="size-3.5 shrink-0 text-muted-foreground" />}
          <span className="truncate text-xs font-semibold text-foreground">{voice.name}</span>
          <Badge variant="outline" className="text-3xs label-caps">
            {voice.requiredTier}
          </Badge>
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-2xs text-muted-foreground">
          <span>{meta.gender === 'male' ? t('Cowo') : t('Cewe')}</span>
          <span aria-hidden>·</span>
          <span>{meta.accent}</span>
          {voice.description && (
            <>
              <span aria-hidden>·</span>
              <span className="min-w-0 truncate">{voice.description}</span>
            </>
          )}
        </span>
      </span>

      <span className="shrink-0">
        {isSelected ? (
          <CheckCircle2 className="size-4 text-accent-cyan-text" />
        ) : (
          <Check className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-60" />
        )}
      </span>
    </button>
  );
}
