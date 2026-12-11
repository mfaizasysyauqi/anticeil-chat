import React, { useState, useRef, useEffect } from 'react';
import { Zap, Gem, Loader2 } from 'lucide-react';
import confetti from 'canvas-confetti';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsBadge,
} from '@/shared/ui/settings-ui';
import { Switch } from '@/shared/ui/switch';
import { uploadMediaToR2, isAnimatedGifUrl } from '@/shared/utils/upload';
import { toast } from 'sonner';
import { colonyApi } from '@/chat/chat-api';
import type { Colony } from '@/chat/chat-types';
import type { ColonyBoostStatus } from '@/features/colonies/domain/entities/colony';
import { BoostScheduleCard } from './boost/boost-schedule-card';
import { BoostProgressPreview } from './boost/boost-progress-preview';
import { BoostImageSection } from './boost/boost-image-section';
import { BoostInviteLinkSection } from './boost/boost-invite-link-section';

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
        <BoostScheduleCard
          boostStatus={boostStatus}
          boostTier={boostTier}
          t={t}
        />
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

        <BoostProgressPreview
          activeColony={activeColony}
          serverBannerUrl={serverBannerUrl}
          boostTier={boostTier}
          boostsCount={boostsCount}
          targetBoosts={targetBoosts}
          showBoostProgressBar={showBoostProgressBar}
          t={t}
        />
      </div>

      <div className="border-b border-border/60 my-6" />

      {/* SECTION 2: COLONY INVITE BACKGROUND (Static LVL 1, GIF LVL 2) */}
      <BoostImageSection
        title={t('Colony Invite Background')}
        description={t(
          'This image will display when your colony invite is viewed in a browser, as well as in invite confirmation screens and Colony Onboarding.',
        )}
        recommendedNote={t(
          'The recommended minimum size is 1920x1080 and recommended aspect ratio is 16:9.',
        )}
        learnMoreLabel={t('Learn more')}
        learnMoreToast={t('Background undangan terpisah dari banner profil maupun daftar saluran.')}
        isUnlocked={boostTier >= 1}
        value={inviteBackgroundUrl}
        placeholderSize="1920 x 1080"
        previewAlt={t('Colony Invite Background')}
        previewDisabledAnimation={isAnimatedGifUrl(inviteBackgroundUrl) && boostTier < 2}
        onUploadClick={() => inviteBackgroundInputRef.current?.click()}
        onRemove={() => {
          setPendingInviteBgFile(null);
          setInviteBackgroundUrl('');
        }}
        onUnlock={handleBoost}
        t={t}
      />

      <div className="border-b border-border/60 my-6" />

      {/* SECTION 3: COLONY BANNER BACKGROUND (Static LVL 1, GIF LVL 2) */}
      <BoostImageSection
        title={t('Colony Banner Background')}
        description={t('This image will display at the top of your channels list.')}
        recommendedNote={t(
          'The recommended minimum size is 960x540 and recommended aspect ratio is 16:9.',
        )}
        learnMoreLabel={t('Learn more.')}
        learnMoreToast={t('Banner colony akan tampil di bagian atas daftar saluran.')}
        isUnlocked={boostTier >= 1}
        value={serverBannerUrl}
        placeholderSize="960 x 540"
        previewAlt={t('Colony Banner Background')}
        previewDisabledAnimation={isAnimatedGifUrl(serverBannerUrl) && boostTier < 2}
        onUploadClick={() => serverBannerInputRef.current?.click()}
        onRemove={() => {
          setPendingServerBannerFile(null);
          setServerBannerUrl('');
        }}
        onUnlock={handleBoost}
        t={t}
      />

      <div className="border-b border-border/60 my-6" />

      {/* SECTION 4: CUSTOM INVITE LINK (LVL 3) */}
      <BoostInviteLinkSection
        boostTier={boostTier}
        customInviteVanity={customInviteVanity}
        onVanityChange={setCustomInviteVanity}
        onUnlock={handleBoost}
        t={t}
      />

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
