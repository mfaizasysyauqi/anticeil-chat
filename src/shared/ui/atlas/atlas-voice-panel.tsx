import { useMemo, useState } from 'react';
import {
  AudioLines,
  Check,
  CheckCircle2,
  Lock,
  Mic,
  Search,
  Share2,
  Square,
  Trash2,
  TriangleAlert,
  Undo2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { cn } from '@/shared/utils/index';
import {
  copilotApi,
  type VoiceProfileDto,
} from '@/shared/api/copilot/copilot-api';
import { setCachedDewBalance } from '@/shared/api/atlas-agent/ai-credits-service';
import { resolveVoiceMeta } from '@/shared/contracts/copilot/resolve-voice-meta';
import type { CopilotPlanTier } from '@/shared/contracts/copilot/index';
import { useAtlasVoiceLibrary } from '@/shared/hooks/atlas/use-atlas-voice-library';
import { useAtlasVoiceRecorder } from '@/shared/hooks/atlas/use-atlas-voice-recorder';
import {
  atlasVoiceGroups,
  type AtlasVoiceFilter,
  type AtlasVoiceGroup,
  type AtlasVoiceGroupId,
} from '@/shared/utils/atlas/atlas-voice-groups';
import { atlasVoicePreference } from '@/shared/utils/atlas/atlas-voice-preference';
import { voiceLanguages } from '@/shared/utils/atlas/voice-languages';
import { DEFAULT_FALLBACK_VOICES } from '@/shared/ui/copilot-launcher/atlas-copilot-voice-utils';

const VOICE_FILTERS: { id: AtlasVoiceFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'preset', label: 'Bawaan' },
  { id: 'mine', label: 'Milikku' },
  { id: 'community', label: 'Komunitas' },
];

const VOICE_GROUP_META: Record<AtlasVoiceGroupId, { label: string; hint: string }> = {
  preset: {
    label: 'Bawaan Kokoro',
    hint: 'Preset Kokoro-82M, gratis di semua paket.',
  },
  mine: {
    label: 'Suara Saya',
    hint: 'Clone dari rekaman kamu sendiri.',
  },
  community: {
    label: 'Komunitas',
    hint: 'Dibagikan pengguna lain dan bisa dipakai siapa saja.',
  },
};

const PLAN_LABELS: Record<CopilotPlanTier, string> = {
  free: 'Gratis',
  pollen: 'Pollen',
  nectar: 'Nectar',
  royal: 'Royal',
};

const CLONE_CONSENT_TEXT =
  'Saya menyetujui suara saya direkam dan digunakan di Anticeil, dan saya memahami bila saya membagikannya, suara ini dapat dipakai seluruh pengguna Atlas Copilot.';

function formatRecorderTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function formatExpiryDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function VoiceGroupIcon({ groupId }: { groupId: AtlasVoiceGroupId }) {
  if (groupId === 'mine') return <Mic className="size-3.5" />;
  if (groupId === 'community') return <Users className="size-3.5" />;
  return <AudioLines className="size-3.5" />;
}

export function AtlasVoicePanel() {
  const { t } = useTranslation();
  const { state, setState, isLoading, reload } = useAtlasVoiceLibrary();
  const recorder = useAtlasVoiceRecorder();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<AtlasVoiceFilter>('all');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(
    () => atlasVoicePreference.read() ?? '',
  );
  const [cloneName, setCloneName] = useState('');
  const [shareToCommunity, setShareToCommunity] = useState(false);
  const [isCloning, setIsCloning] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cloneLanguage, setCloneLanguage] = useState('id');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [shareTarget, setShareTarget] = useState<AtlasVoiceShareTarget | null>(null);
  const [shareConsent, setShareConsent] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const planTier = state?.wallet?.planTier ?? 'free';
  const myUserId = state?.wallet?.userId ?? null;
  const voices = state?.voices && state.voices.length > 0 ? state.voices : DEFAULT_FALLBACK_VOICES;
  const selectedVoice = voices.find((voice) => voice.id === selectedVoiceId) ?? voices[0] ?? null;
  const selectedMeta = selectedVoice ? resolveVoiceMeta(selectedVoice) : null;

  const availableLanguages = useMemo(
    () => Array.from(new Set(voices.map((voice) => (voice.language || 'en').toLowerCase()))).sort(),
    [voices],
  );

  const filteredVoices = useMemo(
    () =>
      languageFilter === 'all'
        ? voices
        : voices.filter((voice) => (voice.language || 'en').toLowerCase() === languageFilter),
    [voices, languageFilter],
  );

  const groups = useMemo(
    () => atlasVoiceGroups.groupAtlasVoices({ voices: filteredVoices, userId: myUserId }),
    [filteredVoices, myUserId],
  );

  const cloneMaxSlots = state?.customCloneMaxSlots ?? 0;
  const cloneUsedSlots = state?.customCloneUsedSlots ?? 0;
  const canClonePlan = cloneMaxSlots > 0;
  const hasCloneSlot = cloneUsedSlots < cloneMaxSlots;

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

  const handleCreateClone = async () => {
    const name = cloneName.trim();
    if (!name || !recorder.recordedAudio) return;

    setIsCloning(true);
    try {
      const result = await copilotApi.cloneVoice({
        name,
        language: cloneLanguage,
        sampleText: t(CLONE_CONSENT_TEXT),
        recordedAudioBase64: recorder.recordedAudio,
        shareToCommunity,
      });
      setState(result.state);
      setSelectedVoiceId(result.id);
      atlasVoicePreference.write(result.id);
      setCloneName('');
      setShareToCommunity(false);
      recorder.reset();
      window.dispatchEvent(new CustomEvent('anticeil_atlas_voice_changed'));
      toast.success(
        result.shared
          ? t('Suara kamu sekarang tersedia untuk komunitas.')
          : t('Suara custom berhasil dibuat.'),
      );
      if (result.rewardDew && result.rewardDew > 0) {
        setCachedDewBalance(Math.floor(result.state.wallet.dewBalanceSeconds / 60));
        toast.success(t('Reward {{dew}} Dew diterima.', { dew: result.rewardDew }));
      }
    } catch (error: unknown) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : t('Gagal membuat suara custom.'),
      );
    } finally {
      setIsCloning(false);
    }
  };

  const handleDeleteVoice = async (voiceId: string) => {
    setDeletingId(voiceId);
    try {
      const result = await copilotApi.deleteClonedVoice(voiceId);
      setState(result.state);
      setPendingDeleteId(null);
      window.dispatchEvent(new CustomEvent('anticeil_atlas_voice_changed'));
      if (selectedVoice?.id === voiceId) {
        const fallback =
          result.state.voices.find((voice) => voice.unlocked) ?? result.state.voices[0];
        if (fallback) {
          setSelectedVoiceId(fallback.id);
          atlasVoicePreference.write(fallback.id);
        }
      }
      toast.success(t('Suara dihapus.'));
    } catch (error: unknown) {
      toast.error(
        error instanceof Error && error.message ? error.message : t('Gagal menghapus suara.'),
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmShare = async () => {
    if (!shareTarget) return;
    if (shareTarget.share && !shareConsent) {
      toast.error(t('Centang persetujuan dulu untuk mendonasikan suara.'));
      return;
    }

    setIsSharing(true);

    try {
      const result = await copilotApi.setVoiceSharing({
        voiceId: shareTarget.voice.id,
        shareToCommunity: shareTarget.share,
        consent: shareConsent,
      });
      setState(result.state);
      toast.success(
        shareTarget.share
          ? t('Suara didonasikan ke komunitas.')
          : t('Suara ditarik dari komunitas.'),
      );
      if (result.rewardDew && result.rewardDew > 0) {
        setCachedDewBalance(Math.floor(result.state.wallet.dewBalanceSeconds / 60));
        toast.success(t('Reward {{dew}} Dew diterima.', { dew: result.rewardDew }));
      }
      setShareTarget(null);
      setShareConsent(false);
    } catch (error: unknown) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : t('Gagal memperbarui berbagi suara.'),
      );
    } finally {
      setIsSharing(false);
    }
  };

  const renderGroup = (group: AtlasVoiceGroup) => {
    if (filter !== 'all' && filter !== group.id) return null;

    const visible = atlasVoiceGroups.filterAtlasVoiceGroup({ group, filter, query });
    const isSearching = query.trim() !== '';
    const emptyMessage = isSearching
      ? t('Tidak ada suara yang cocok.')
      : group.id === 'mine'
        ? t('Kamu belum punya suara clone.')
        : group.id === 'community'
          ? t('Belum ada suara komunitas yang dibagikan.')
          : t('Tidak ada preset suara.');

    return (
      <section key={group.id} className="space-y-1.5">
        <div className="flex items-center gap-2 px-0.5">
          <span className="text-muted-foreground">
            <VoiceGroupIcon groupId={group.id} />
          </span>
          <h3 className="label-caps text-2xs font-bold text-muted-foreground">
            {t(VOICE_GROUP_META[group.id].label)}
          </h3>
          <span className="rounded-full bg-muted/60 px-1.5 text-2xs font-medium text-muted-foreground">
            {group.voices.length}
          </span>
          <p className="ml-auto hidden min-w-0 truncate text-2xs text-muted-foreground/80 sm:block">
            {t(VOICE_GROUP_META[group.id].hint)}
          </p>
        </div>

        {visible.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border/70 px-3 py-2.5 text-2xs text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          <div className="space-y-1.5">
            {visible.map((voice) => (
              <AtlasVoiceRow
                key={voice.id}
                voice={voice}
                isSelected={selectedVoice?.id === voice.id}
                isOwnVoice={voice.provider === 'custom_clone' && voice.ownerUserId === myUserId}
                isPendingDelete={pendingDeleteId === voice.id}
                isDeleting={deletingId === voice.id}
                onSelect={() => handleSelectVoice(voice)}
                onRequestDelete={() => setPendingDeleteId(voice.id)}
                onCancelDelete={() => setPendingDeleteId(null)}
                onConfirmDelete={() => {
                  handleDeleteVoice(voice.id).catch(() => undefined);
                }}
                onToggleShare={() =>
                  setShareTarget({ voice, share: voice.shareToCommunity !== true })
                }
              />
            ))}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">{t('Suara Atlas')}</h2>
          <p className="text-xs text-muted-foreground">
            {t(
              'Kelola suara Kokoro-82M untuk Atlas Copilot, Live Dub, dan Full Assist. Pilihan dipakai untuk sesi berikutnya.',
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
        <div className="flex flex-wrap items-center gap-1">
          {VOICE_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1 text-2xs font-medium transition-colors',
                filter === item.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-muted/40 text-muted-foreground hover:text-foreground',
              )}
            >
              {t(item.label)}
            </button>
          ))}
          {availableLanguages.length > 1 && (
            <Select value={languageFilter} onValueChange={setLanguageFilter}>
              <SelectTrigger className="h-7 w-[160px] rounded-full text-2xs">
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
        <div className="space-y-4">{groups.map(renderGroup)}</div>
      )}

      <section className="rounded-xl border border-border bg-card/40">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-accent-teal/30 bg-accent-teal/10 text-accent-teal-text">
              <Mic className="size-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-foreground">{t('Buat Suara Clone')}</h3>
              <p className="text-2xs text-muted-foreground">
                {t('Rekam 10–30 detik suaramu, lalu simpan sebagai suara Atlas.')}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="shrink-0 text-3xs">
            {canClonePlan
              ? t('{{used}}/{{max}} slot', { used: cloneUsedSlots, max: cloneMaxSlots })
              : t('Nectar')}
          </Badge>
        </div>

        <div className="space-y-3 px-4 py-3">
          {!state ? (
            <p className="text-2xs text-muted-foreground">{t('Data paket belum tersedia.')}</p>
          ) : !canClonePlan ? (
            <div className="flex items-start gap-2">
              <Lock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <p className="text-2xs leading-relaxed text-muted-foreground">
                {t(
                  'Kloning suara tersedia untuk paket Nectar dan Royal. Paket kamu sekarang: {{plan}}.',
                  { plan: t(PLAN_LABELS[planTier]) },
                )}
              </p>
            </div>
          ) : !hasCloneSlot ? (
            <p className="text-2xs leading-relaxed text-muted-foreground">
              {t(
                'Semua slot terpakai. Hapus salah satu suara milikmu di atas untuk membuat yang baru.',
              )}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={cloneName}
                  onChange={(event) => setCloneName(event.target.value)}
                  placeholder={t('Nama suara (mis. Suaraku)')}
                  aria-label={t('Nama suara')}
                  maxLength={60}
                  className="h-9 min-w-[180px] flex-1 bg-background/70 text-xs"
                />
                <Select value={cloneLanguage} onValueChange={setCloneLanguage}>
                  <SelectTrigger
                    className="h-9 w-[170px] bg-background/70 text-xs"
                    aria-label={t('Bahasa suara')}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {voiceLanguages.list.map((item) => (
                      <SelectItem key={item.code} value={item.code} className="text-xs">
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant={recorder.isRecording ? 'destructive' : 'outline'}
                  className="h-9 cursor-pointer"
                  onClick={
                    recorder.isRecording
                      ? recorder.stop
                      : () => {
                          recorder.start().catch(() => undefined);
                        }
                  }
                >
                  {recorder.isRecording ? (
                    <>
                      <Square className="size-3" />
                      {t('Stop')} · {formatRecorderTime(recorder.elapsedSeconds)}
                    </>
                  ) : (
                    <>
                      <Mic className="size-3.5" />
                      {t('Rekam')}
                    </>
                  )}
                </Button>
                {recorder.recordedAudio && (
                  <audio controls src={recorder.recordedAudio} className="h-9 max-w-[220px]" />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex max-w-sm items-start gap-2 text-2xs text-muted-foreground">
                  <Checkbox
                    checked={shareToCommunity}
                    onCheckedChange={setShareToCommunity}
                    className="mt-0.5"
                  />
                  <span>
                    {t(
                      'Bagikan ke komunitas: semua pengguna Atlas bisa memakai suara ini dan suara disimpan permanen. Kalau tidak dibagikan, suara dihapus 90 hari setelah paket Nectar/Royal berakhir.',
                    )}
                  </span>
                </label>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 cursor-pointer"
                  loading={isCloning}
                  disabled={!cloneName.trim() || !recorder.recordedAudio}
                  onClick={() => {
                    handleCreateClone().catch(() => undefined);
                  }}
                >
                  {t('Buat Suara')}
                </Button>
              </div>

              <p className="text-2xs leading-relaxed text-muted-foreground/80">
                {t(CLONE_CONSENT_TEXT)}
              </p>
            </>
          )}
        </div>
      </section>

      <SmallDialog
        open={shareTarget != null}
        onOpenChange={(open) => {
          if (!open) {
            setShareTarget(null);
            setShareConsent(false);
          }
        }}
        onClose={() => {
          setShareTarget(null);
          setShareConsent(false);
        }}
        title={
          shareTarget?.share ? t('Donasikan suara ke komunitas') : t('Tarik suara dari komunitas')
        }
        description={
          shareTarget?.share
            ? t('Suara ini akan tersedia untuk semua pengguna Atlas dan disimpan permanen.')
            : t(
                'Suara ini tidak lagi bisa dipakai pengguna lain dan kembali mengikuti masa berlaku 90 hari.',
              )
        }
        icon={<Share2 className="size-5 text-primary" />}
        variant="default"
        confirmLabel={shareTarget?.share ? t('Donasikan') : t('Tarik')}
        onConfirm={() => {
          handleConfirmShare().catch(() => undefined);
        }}
        isLoading={isSharing}
      >
        {shareTarget?.share && (
          <div className="space-y-2">
            <label className="flex cursor-pointer items-start gap-2 text-2xs text-muted-foreground">
              <Checkbox
                checked={shareConsent}
                onCheckedChange={setShareConsent}
                className="mt-0.5"
              />
              <span>
                {t(
                  'Saya menyetujui suara saya dipakai seluruh pengguna Atlas dan disimpan permanen di komunitas.',
                )}
              </span>
            </label>
            <p className="text-2xs text-muted-foreground/80">
              {t('Setiap suara yang didonasikan mendapat reward Dew (maksimal 2 suara per akun).')}
            </p>
          </div>
        )}
      </SmallDialog>
    </div>
  );
}

function AtlasVoiceRow({
  voice,
  isSelected,
  isOwnVoice,
  isPendingDelete,
  isDeleting,
  onSelect,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onToggleShare,
}: AtlasVoiceRowProps) {
  const { t } = useTranslation();
  const meta = resolveVoiceMeta(voice);
  const isCommunity = voice.provider === 'custom_clone' && !isOwnVoice;
  const isSharedByMe = isOwnVoice && voice.shareToCommunity === true;
  const expiry =
    isOwnVoice && !isSharedByMe && voice.expiresAt ? formatExpiryDate(voice.expiresAt) : '';

  return (
    <div
      className={cn(
        'group flex items-center rounded-xl border transition-colors',
        isSelected
          ? 'border-accent-cyan/60 bg-accent-cyan/5'
          : 'border-border bg-card/50 hover:bg-muted/30',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isSelected}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg border',
            isSelected
              ? 'border-accent-cyan/40 bg-accent-cyan/10 text-accent-cyan-text'
              : 'border-border bg-muted/40 text-muted-foreground',
          )}
        >
          {voice.provider === 'custom_clone' ? (
            <Mic className="size-4" />
          ) : (
            <AudioLines className="size-4" />
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            {!voice.unlocked && <Lock className="size-3.5 shrink-0 text-muted-foreground" />}
            <span className="truncate text-xs font-semibold text-foreground">{voice.name}</span>
            {isCommunity && (
              <Badge className="border-accent-teal/40 bg-accent-teal/10 text-3xs text-accent-teal-text">
                {t('Komunitas')}
              </Badge>
            )}
            {isSharedByMe && (
              <Badge variant="outline" className="text-3xs">
                {t('Dibagikan')}
              </Badge>
            )}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-2xs text-muted-foreground">
            <span>{meta.gender === 'male' ? t('Cowo') : t('Cewe')}</span>
            <span aria-hidden>·</span>
            <span>
              {voice.provider === 'custom_clone'
                ? voiceLanguages.label(voice.language)
                : meta.accent}
            </span>
            {voice.description && (
              <>
                <span aria-hidden>·</span>
                <span className="min-w-0 truncate">{voice.description}</span>
              </>
            )}
            {expiry && (
              <>
                <span aria-hidden>·</span>
                <span>{t('Kedaluwarsa {{date}}', { date: expiry })}</span>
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

      {isOwnVoice && (
        <button
          type="button"
          onClick={onToggleShare}
          aria-label={
            voice.shareToCommunity ? t('Tarik dari komunitas') : t('Donasikan ke komunitas')
          }
          title={voice.shareToCommunity ? t('Tarik dari komunitas') : t('Donasikan ke komunitas')}
          className="mr-1 cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {voice.shareToCommunity ? (
            <Undo2 className="size-3.5" />
          ) : (
            <Share2 className="size-3.5" />
          )}
        </button>
      )}

      {isOwnVoice &&
        (isPendingDelete ? (
          <div className="flex shrink-0 items-center gap-1 pr-2">
            <Button
              type="button"
              size="xs"
              variant="destructive"
              loading={isDeleting}
              onClick={onConfirmDelete}
            >
              {t('Hapus')}
            </Button>
            <Button type="button" size="xs" variant="ghost" onClick={onCancelDelete}>
              {t('Batal')}
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onRequestDelete}
            aria-label={t('Hapus suara {{name}}', { name: voice.name })}
            title={t('Hapus suara')}
            className="mr-2 cursor-pointer rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Trash2 className="size-3.5" />
          </button>
        ))}
    </div>
  );
}

interface AtlasVoiceShareTarget {
  voice: VoiceProfileDto;
  share: boolean;
}

interface AtlasVoiceRowProps {
  voice: VoiceProfileDto;
  isSelected: boolean;
  isOwnVoice: boolean;
  isPendingDelete: boolean;
  isDeleting: boolean;
  onSelect: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onToggleShare: () => void;
}
