import React, { useState, useRef, useEffect } from 'react';
import {
  Zap,
  Gem,
  ImagePlus,
  ChevronDown,
  Camera,
  Plus,
  LayoutGrid,
  Compass,
  Calendar,
  Hash,
  Volume2,
  PanelLeftClose,
  Clock,
  Trash2,
  Loader2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsBadge,
  SettingsCard,
  SettingsInput,
} from '@/shared/ui/settings-ui';
import { Switch } from '@/shared/ui/switch';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { SmartGifImage } from '@/shared/ui/smart-gif-image';
import { ColonyAvatar } from '@/features/colonies/components/colony-icon';
import { uploadMediaToR2, isAnimatedGifUrl } from '@/shared/utils/upload';
import { toast } from 'sonner';
import { colonyApi } from '@/chat/chat-api';
import type { Colony } from '@/chat/chat-types';
import type { ColonyBoostStatus } from '@/features/colonies/domain/entities/colony';
import { useTranslation } from '@/core/i18n';

interface BoostTabProps {
  activeColony: Colony;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function BoostTab({
  activeColony,
  onUpdateColony,
  onClose,
  t,
}: BoostTabProps) {
  const { t: tx, locale } = useTranslation();
  const [isBoostingServer, setIsBoostingServer] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Boost Tier and Count
  const [boostsCount, setBoostsCount] = useState<number>(
    activeColony.boostsCount || 0,
  );
  const [boostTier, setBoostTier] = useState<number>(
    activeColony.boostTier || 0,
  );
  const [boostStatus, setBoostStatus] = useState<ColonyBoostStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    colonyApi
      .getBoostStatus(activeColony.id)
      .then((res) => {
        if (cancelled) return;
        setBoostStatus(res as ColonyBoostStatus);
        if (typeof res.boostsCount === 'number') setBoostsCount(res.boostsCount);
        if (typeof res.boostTier === 'number') setBoostTier(res.boostTier);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeColony.id, activeColony.boostsCount, activeColony.boostTier]);

  // Settings states
  const [showBoostProgressBar, setShowBoostProgressBar] = useState<boolean>(
    Boolean(activeColony.showBoostProgressBar),
  );
  const [serverBannerUrl, setServerBannerUrl] = useState<string>(
    activeColony.serverBannerUrl || '',
  );
  const [inviteBackgroundUrl, setInviteBackgroundUrl] = useState<string>(
    activeColony.inviteBackgroundUrl || '',
  );
  const [pendingServerBannerFile, setPendingServerBannerFile] = useState<File | null>(null);
  const [pendingInviteBgFile, setPendingInviteBgFile] = useState<File | null>(null);
  const [customInviteVanity, setCustomInviteVanity] = useState<string>(
    activeColony.customInviteVanity || '',
  );

  // Hidden file inputs
  const serverBannerInputRef = useRef<HTMLInputElement | null>(null);
  const inviteBackgroundInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (serverBannerUrl.startsWith('blob:')) URL.revokeObjectURL(serverBannerUrl);
    };
  }, [serverBannerUrl]);

  useEffect(() => {
    return () => {
      if (inviteBackgroundUrl.startsWith('blob:')) URL.revokeObjectURL(inviteBackgroundUrl);
    };
  }, [inviteBackgroundUrl]);

  // Target boosts for current tier goal
  const targetBoosts = boostTier >= 3 ? 14 : boostTier === 2 ? 14 : boostTier === 1 ? 7 : 2;

  const handleBoostImageSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'server' | 'invite',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error(t('Ukuran file maksimal 10 MB.'));
      e.target.value = '';
      return;
    }
    const isGif = file.type === 'image/gif' || isAnimatedGifUrl(file.name);
    if (isGif && boostTier < 2) {
      toast.error(t('Banner animasi (GIF) membutuhkan Colony Boost Level 2.'));
      e.target.value = '';
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    if (kind === 'server') {
      setPendingServerBannerFile(file);
      setServerBannerUrl(previewUrl);
      toast.success(t('Colony Banner berhasil dipilih!'));
    } else {
      setPendingInviteBgFile(file);
      setInviteBackgroundUrl(previewUrl);
      toast.success(t('Invite Background berhasil dipilih!'));
    }
    e.target.value = '';
  };

  const handleBoost = async () => {
    setIsBoostingServer(true);
    try {
      const res = await colonyApi.boostHub(activeColony.id);
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      setBoostsCount(res.boostsCount);
      setBoostTier(res.boostTier);
      colonyApi
        .getBoostStatus(activeColony.id)
        .then((status) => setBoostStatus(status as ColonyBoostStatus))
        .catch(() => {});
      await onUpdateColony(activeColony.id, {
        boostsCount: res.boostsCount,
        boostTier: res.boostTier,
      });
      toast.success(
        t('Colony berhasil di-boost! Sekarang di Tingkat {{tier}} ⚡🎉', { tier: res.boostTier }),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal melakukan boost colony.'));
    } finally {
      setIsBoostingServer(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      let finalServerBannerUrl = serverBannerUrl;
      if (pendingServerBannerFile) {
        const uploaded = await uploadMediaToR2(pendingServerBannerFile, undefined, {
          scope: 'colony',
          colonyId: activeColony.id,
        });
        if (uploaded.url) finalServerBannerUrl = uploaded.url;
      }

      let finalInviteBgUrl = inviteBackgroundUrl;
      if (pendingInviteBgFile) {
        const uploaded = await uploadMediaToR2(pendingInviteBgFile, undefined, {
          scope: 'colony',
          colonyId: activeColony.id,
        });
        if (uploaded.url) finalInviteBgUrl = uploaded.url;
      }

      const updates: Partial<Colony> = { showBoostProgressBar };
      if (pendingServerBannerFile || finalServerBannerUrl !== (activeColony.serverBannerUrl || '')) {
        updates.serverBannerUrl = finalServerBannerUrl || '';
      }
      if (pendingInviteBgFile || finalInviteBgUrl !== (activeColony.inviteBackgroundUrl || '')) {
        updates.inviteBackgroundUrl = finalInviteBgUrl || '';
      }
      if (customInviteVanity !== (activeColony.customInviteVanity || '')) {
        updates.customInviteVanity = customInviteVanity;
      }

      await onUpdateColony(activeColony.id, updates);
      setPendingServerBannerFile(null);
      setPendingInviteBgFile(null);
      toast.success(t('Pengaturan Boost Perks berhasil disimpan! ⚡'));
      onClose?.();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan pengaturan Boost Perks.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full space-y-8">
      {/* Hidden File Inputs */}
      <input
        type="file"
        ref={serverBannerInputRef}
        onChange={(e) => handleBoostImageSelect(e, 'server')}
        accept="image/*"
        className="hidden"
      />

      <input
        type="file"
        ref={inviteBackgroundInputRef}
        onChange={(e) => handleBoostImageSelect(e, 'invite')}
        accept="image/*"
        className="hidden"
      />

      <SettingsPageHeader
        title={t('Boost Perks')}
        description={t('Kelola fitur dan fasilitas eksklusif dari Colony Boosting.')}
        actions={
          <>
            <SettingsBadge tone="primary" className="text-xs px-3 py-1 font-bold gap-1.5">
              <Gem className="w-3.5 h-3.5" />
              <span>
                {t('Level')} {boostTier} • {boostsCount} {t('Boosts')}
              </span>
            </SettingsBadge>

            <SettingsButton
              variant="primary"
              size="default"
              disabled={isBoostingServer}
              onClick={handleBoost}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{isBoostingServer ? t('Memproses...') : t('Boost (+1)')}</span>
            </SettingsButton>
          </>
        }
      />

      {boostStatus && boostStatus.schedule.length > 0 && (
        <SettingsCard padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary shrink-0" />
              <div>
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  {t('Jadwal Reset Bulanan per Boost & Level')}
                </h3>
                <p className="text-2xs text-muted-foreground">
                  {t('Setiap boost berlaku 1 bulan dari tanggal aktivasi. Ketika boost berakhir, level dihitung ulang dari sisa boost yang masih aktif.')}
                </p>
              </div>
            </div>
            {boostStatus.nextResetAt && (
              <SettingsBadge tone="warning">
                {t('Reset terdekat:')}{' '}
                {new Date(boostStatus.nextResetAt).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </SettingsBadge>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {boostStatus.schedule.map((item, idx) => (
              <div
                key={`${item.expiresAt}_${idx}`}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-border text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-foreground">
                    {tx('{{count}}x Boost • Tgl {{day}}', {
                      count: item.boostCount,
                      day: item.billingDayOfMonth,
                    })}
                  </div>
                  <div className="text-2xs text-muted-foreground">
                    {t('Mulai')}{' '}
                    {new Date(item.startedAt).toLocaleDateString(
                      locale === 'en' ? 'en-US' : 'id-ID',
                      {
                        day: 'numeric',
                        month: 'short',
                      },
                    )}{' '}
                    → {t('Reset')}{' '}
                    {new Date(item.expiresAt).toLocaleDateString(
                      locale === 'en' ? 'en-US' : 'id-ID',
                      {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      },
                    )}
                  </div>
                </div>
                <SettingsBadge
                  tone={item.isolatedTierIfExpired < boostTier ? 'warning' : 'default'}
                >
                  {t('Jika reset: Lv.')} {item.isolatedTierIfExpired}
                </SettingsBadge>
              </div>
            ))}
          </div>
        </SettingsCard>
      )}

      {/* SECTION 1: SHOW BOOST PROGRESS BAR WITH LIVE CHANNEL LIST MOCKUP */}
      <div className="flex flex-col lg:flex-row gap-8 items-start justify-between">
        {/* Left Side: Description & Switch */}
        <div className="flex-1 space-y-4 max-w-md">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                {t('Show Boost progress bar')}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {t(
                  'Colonies with the Boost progress bar enabled get more Boosts. This progress bar will display in your channel list, attached to your colony name (or colony banner if you have one set).',
                )}
              </p>
            </div>
            <Switch
              checked={showBoostProgressBar}
              onCheckedChange={setShowBoostProgressBar}
            />
          </div>
        </div>

        {/* Right Side: Discord Client Mockup (Discord 1:1 Parity) */}
        <div className="w-full sm:w-[320px] shrink-0">
          <div className="rounded-2xl border border-border/80 bg-sidebar shadow-2xl overflow-hidden flex h-[296px] select-none">
            {/* Left miniature Anticeil Mini Rail */}
            <div className="w-12 bg-background flex flex-col items-center py-2.5 gap-2 border-r border-sidebar-border shrink-0">
              <div className="size-8 rounded-[10px] bg-sidebar-accent flex items-center justify-center">
                <AnticeilLogo className="w-4 h-4" />
              </div>
              <div className="size-8 rounded-[10px] bg-sidebar-accent/70 flex items-center justify-center text-muted-foreground">
                <LayoutGrid className="w-3.5 h-3.5" />
              </div>
              <div className="size-8 rounded-[10px] bg-sidebar-accent/70 flex items-center justify-center text-muted-foreground">
                <Compass className="w-3.5 h-3.5" />
              </div>
              <div className="size-8 rounded-[10px] bg-sidebar-accent/70 flex items-center justify-center text-muted-foreground">
                <Plus className="w-3.5 h-3.5" />
              </div>
              <div className="w-5 h-px bg-sidebar-border my-0.5" />
              <div className="relative flex items-center justify-center w-full">
                <div className="absolute left-0 w-[3px] h-5 bg-foreground rounded-r-full" />
                <ColonyAvatar hub={activeColony} size="sm" className="size-8 rounded-[10px]" />
              </div>
            </div>

            {/* Right Anticeil Colony Sidebar Preview */}
            <div className="flex-1 bg-sidebar flex flex-col min-w-0">
              {/* Colony Header (Static at LVL 1+, GIF at LVL 2+) */}
              {serverBannerUrl &&
              boostTier >= (isAnimatedGifUrl(serverBannerUrl) ? 2 : 1) ? (
                <div className="h-24 p-2.5 relative flex items-start justify-between border-b border-sidebar-border overflow-hidden">
                  <SmartGifImage
                    src={serverBannerUrl}
                    alt={activeColony?.name || t('Colony')}
                    showGifBadge={false}
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-scrim via-scrim/25 to-scrim/50 pointer-events-none" />
                  <div className="relative z-10 flex items-center gap-1.5 min-w-0 text-scrim-foreground">
                    <ColonyAvatar hub={activeColony} size="sm" className="size-5 rounded-md text-[9px]" />
                    <span className="text-xs font-bold truncate drop-shadow-sm">
                      {activeColony?.name || t('Colony')}
                    </span>
                  </div>
                  <div className="relative z-10 flex items-center gap-1 text-scrim-muted shrink-0">
                    <ChevronDown className="w-3.5 h-3.5" />
                    <PanelLeftClose className="w-3.5 h-3.5" />
                  </div>
                </div>
              ) : (
                <div className="h-10 px-2.5 border-b border-sidebar-border flex items-center justify-between gap-1.5 shrink-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ColonyAvatar hub={activeColony} size="sm" className="size-5 rounded-md text-[9px]" />
                    <span className="text-xs font-bold text-foreground truncate">
                      {activeColony?.name || t('Colony')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-muted-foreground shrink-0">
                    <ChevronDown className="w-3.5 h-3.5" />
                    <PanelLeftClose className="w-3.5 h-3.5" />
                  </div>
                </div>
              )}

              {/* Dynamic Boost Goal Bar attached under header */}
              {showBoostProgressBar && (
                <div className="px-2.5 py-2 bg-sidebar-accent/60 border-b border-sidebar-border transition-all">
                  <div className="flex items-center justify-between text-xss mb-1">
                    <span className="font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-info-text to-accent-indigo-text">
                      {t('Boost Goal')}
                    </span>
                    <span className="text-muted-foreground font-semibold">
                      {tx('{{current}}/{{target}} Boosts', {
                        current: boostsCount,
                        target: targetBoosts,
                      })}{' '}
                      &gt;
                    </span>
                  </div>
                  <div className="w-full bg-background rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-gradient-to-r from-accent-pink via-accent-purple to-accent-indigo h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.max(10, (boostsCount / targetBoosts) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Real Sidebar Items & Channels */}
              <div className="p-2 space-y-2.5 overflow-hidden flex-1 text-xs">
                <div className="space-y-0.5 text-muted-foreground">
                  <div className="flex items-center gap-2 px-1.5 py-1 rounded text-2xs font-semibold">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('0 Events')}</span>
                  </div>
                  <div className="flex items-center gap-2 px-1.5 py-1 rounded text-2xs font-semibold">
                    <Gem className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('Colony Boosts')}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="px-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/70">
                    {t('TEXT CHANNELS')} (1)
                  </div>
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-sidebar-accent text-foreground text-2xs font-semibold">
                    <Hash className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>general</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="px-1.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground/70">
                    {t('VOICE CHANNELS')} (1)
                  </div>
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-md text-muted-foreground text-2xs font-medium">
                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                    <span>General</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-b border-border/60 my-6" />

      {/* SECTION 2: COLONY INVITE BACKGROUND (Static LVL 1, GIF LVL 2) */}
      <div className="flex flex-col lg:flex-row gap-8 items-start justify-between">
        <div className="flex-1 space-y-3 max-w-md">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-foreground">
              {t('Colony Invite Background')}
            </h3>
            <SettingsBadge tone="primary" className="font-extrabold">
              <Gem className="w-3 h-3" />
              {t('LVL 1')}
            </SettingsBadge>
            <SettingsBadge tone="warning" className="font-bold">
              {t('GIF: LVL 2')}
            </SettingsBadge>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            {t(
              'This image will display when your colony invite is viewed in a browser, as well as in invite confirmation screens and Colony Onboarding.',
            )}
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t(
              'The recommended minimum size is 1920x1080 and recommended aspect ratio is 16:9.',
            )}{' '}
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                toast.info(t('Background undangan terpisah dari banner profil maupun daftar saluran.'));
              }}
              className="text-primary hover:underline font-semibold"
            >
              {t('Learn more')}
            </a>
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-2">
            {boostTier >= 1 ? (
              <>
                <SettingsButton
                  variant="primary"
                  size="default"
                  onClick={() => inviteBackgroundInputRef.current?.click()}
                >
                  <Camera className="w-3.5 h-3.5" />
                  {inviteBackgroundUrl ? t('Change Background') : t('Upload Background')}
                </SettingsButton>
                {inviteBackgroundUrl && (
                  <SettingsButton
                    variant="destructive"
                    size="default"
                    onClick={() => {
                      setPendingInviteBgFile(null);
                      setInviteBackgroundUrl('');
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('Hapus')}
                  </SettingsButton>
                )}
              </>
            ) : (
              <SettingsButton
                variant="primary"
                size="default"
                onClick={handleBoost}
                className="rounded-full px-5"
              >
                <Gem className="w-4 h-4" />
                <span>{t('Unlock with Boosting')}</span>
              </SettingsButton>
            )}
          </div>
        </div>

        {/* 16:9 Preview Card */}
        <div className="w-full sm:w-[320px] shrink-0">
          <div
            onClick={() => {
              if (boostTier >= 1) {
                inviteBackgroundInputRef.current?.click();
              } else {
                toast.info(t('Fitur ini membutuhkan Colony Boost Level 1 (GIF: Level 2).'));
              }
            }}
            className="aspect-video rounded-2xl bg-transparent border border-border relative overflow-hidden flex items-center justify-center group cursor-pointer hover:border-primary/60 transition-colors"
          >
            {inviteBackgroundUrl ? (
              <SmartGifImage
                src={inviteBackgroundUrl}
                alt={t('Colony Invite Background')}
                disabledAnimation={isAnimatedGifUrl(inviteBackgroundUrl) && boostTier < 2}
                badgeClassName="absolute bottom-3 left-3"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
              />
            ) : (
              <span className="text-xs text-muted-foreground/60 font-semibold">
                1920 x 1080
              </span>
            )}
            <div className="absolute top-3 right-3 z-20 p-1.5 rounded-lg border border-border bg-background/80 text-muted-foreground group-hover:text-foreground transition-colors">
              <ImagePlus className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>

      <div className="border-b border-border/60 my-6" />

      {/* SECTION 3: COLONY BANNER BACKGROUND (Static LVL 1, GIF LVL 2) */}
      <div className="flex flex-col lg:flex-row gap-8 items-start justify-between">
        <div className="flex-1 space-y-3 max-w-md">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-foreground">
              {t('Colony Banner Background')}
            </h3>
            <SettingsBadge tone="primary" className="font-extrabold">
              <Gem className="w-3 h-3" />
              {t('LVL 1')}
            </SettingsBadge>
            <SettingsBadge tone="warning" className="font-bold">
              {t('GIF: LVL 2')}
            </SettingsBadge>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('This image will display at the top of your channels list.')}
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t(
              'The recommended minimum size is 960x540 and recommended aspect ratio is 16:9.',
            )}{' '}
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                toast.info(t('Banner colony akan tampil di bagian atas daftar saluran.'));
              }}
              className="text-primary hover:underline font-semibold"
            >
              {t('Learn more.')}
            </a>
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-2">
            {boostTier >= 1 ? (
              <>
                <SettingsButton
                  variant="primary"
                  size="default"
                  onClick={() => serverBannerInputRef.current?.click()}
                >
                  <Camera className="w-3.5 h-3.5" />
                  {serverBannerUrl ? t('Change Background') : t('Upload Background')}
                </SettingsButton>
                {serverBannerUrl && (
                  <SettingsButton
                    variant="destructive"
                    size="default"
                    onClick={() => {
                      setPendingServerBannerFile(null);
                      setServerBannerUrl('');
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('Hapus')}
                  </SettingsButton>
                )}
              </>
            ) : (
              <SettingsButton
                variant="primary"
                size="default"
                onClick={handleBoost}
                className="rounded-full px-5"
              >
                <Gem className="w-4 h-4" />
                <span>{t('Unlock with Boosting')}</span>
              </SettingsButton>
            )}
          </div>
        </div>

        {/* 16:9 Preview Card */}
        <div className="w-full sm:w-[320px] shrink-0">
          <div
            onClick={() => {
              if (boostTier >= 1) {
                serverBannerInputRef.current?.click();
              } else {
                toast.info(t('Fitur ini membutuhkan Colony Boost Level 1 (GIF: Level 2).'));
              }
            }}
            className="aspect-video rounded-2xl bg-transparent border border-border relative overflow-hidden flex items-center justify-center group cursor-pointer hover:border-primary/60 transition-colors"
          >
            {serverBannerUrl ? (
              <SmartGifImage
                src={serverBannerUrl}
                alt={t('Colony Banner Background')}
                disabledAnimation={isAnimatedGifUrl(serverBannerUrl) && boostTier < 2}
                badgeClassName="absolute bottom-3 left-3"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
              />
            ) : (
              <span className="text-xs text-muted-foreground/60 font-semibold">
                960 x 540
              </span>
            )}
            <div className="absolute top-3 right-3 z-20 p-1.5 rounded-lg border border-border bg-background/80 text-muted-foreground group-hover:text-foreground transition-colors">
              <ImagePlus className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>

      <div className="border-b border-border/60 my-6" />

      {/* SECTION 4: CUSTOM INVITE LINK (LVL 3) */}
      <div className="space-y-3 max-w-xl">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-foreground">
            {t('Custom Invite Link')}
          </h3>
          <SettingsBadge tone="primary" className="font-extrabold">
            <Gem className="w-3 h-3" />
            {t('LVL 3')}
          </SettingsBadge>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          {t(
            "Bring others to your colony easily with your own customized invite link. Heads up though, anyone with the link can join and you'll need at least one text channel that is open to all colony members.",
          )}{' '}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              toast.info(t('Tautan undangan kustom vanity URL untuk colony tingkat 3.'));
            }}
            className="text-primary hover:underline font-semibold"
          >
            {t('Learn more.')}
          </a>
        </p>

        <div className="pt-2">
          {boostTier >= 3 ? (
            <div className="flex items-center gap-2 max-w-md">
              <span className="text-xs text-muted-foreground font-mono shrink-0">
                {typeof window !== 'undefined' ? window.location.origin : 'https://anticeil.com'}/invite/
              </span>
              <SettingsInput
                type="text"
                value={customInviteVanity}
                onChange={(e) =>
                  setCustomInviteVanity(
                    e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''),
                  )
                }
                placeholder="nama-colony-kustom"
                className="font-semibold"
              />
            </div>
          ) : (
            <SettingsButton
              variant="primary"
              size="default"
              onClick={handleBoost}
              className="rounded-full px-5"
            >
              <Gem className="w-4 h-4" />
              <span>{t('Unlock with Boosting')}</span>
            </SettingsButton>
          )}
        </div>
      </div>

      {/* Footer Save & Cancel Buttons */}
      <div className="pt-6 border-t border-border/60 flex items-center gap-3">
        <SettingsButton
          variant="primary"
          size="default"
          disabled={isSaving}
          onClick={handleSave}
          className="px-5"
        >
          {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          {isSaving ? t('Menyimpan...') : t('Simpan Perubahan')}
        </SettingsButton>
        {onClose && (
          <SettingsButton
            variant="outline"
            size="default"
            disabled={isSaving}
            onClick={onClose}
          >
            {t('Batal')}
          </SettingsButton>
        )}
      </div>
    </div>
  );
}
