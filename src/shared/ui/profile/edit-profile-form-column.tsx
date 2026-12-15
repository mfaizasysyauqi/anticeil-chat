import { toast } from 'sonner';
import { Image as ImageIcon, Layers, Pencil, Plus, Trash2, Zap } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';
import { NAMEPLATES_LIST } from '@/shared/contracts/profile/nameplates';
import { NAMEPLATE_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import { FRAME_OPTIONS, EFFECT_OPTIONS } from '@/shared/contracts/profile/profile-constants';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { NameplateRenderer } from '@/shared/ui/nameplate-renderer';
import { getNameplateTextClassName, useNameplateTextTone } from '@/shared/ui/nameplate-text-tone';
import { NectarLockedSection } from '@/shared/ui/profile/nectar-locked-section.tsx';
import { EditProfileAvatarSection } from '@/shared/ui/profile/edit-profile-avatar-section.tsx';
import type { EditProfileFormColumnProps } from '@/shared/ui/profile/edit-profile-form-column-types.ts';

export function EditProfileFormColumn({
  activeViewMode,
  setActiveViewMode,
  profileNameplate,
  onOpenNameplate,
  onHoverNameplateEnter,
  onHoverNameplateLeave,
  hoveredShopNameplate,
  avatarInputRef,
  bannerInputRef,
  compressAndLoadImage,
  setProfileAvatarUrl,
  setProfileBannerUrl,
  setProfileBannerColor,
  profileBannerColor,
  profileBannerUrl,
  profileAvatarUrl,
  activeAvatar,
  currentUserName,
  onSelectImage,
  onOpenAvatarDecoration,
  onHoverDecorationEnter,
  onHoverDecorationLeave,
  hoveredShopDecorationName,
  effectiveDecoration,
  onOpenProfileEffect,
  onOpenProfileFrame,
  onHoverEffectEnter,
  onHoverEffectLeave,
  hoveredShopEffectName,
  effectiveProfileEffect,
  onHoverFrameEnter,
  onHoverFrameLeave,
  hoveredShopFrameName,
  effectiveProfileFrame,
  profileEffect,
  profileFrame,
  displayNameStyle,
  appTheme,
  themePrimary,
  themeAccent,
  onNectarCta,
  onPreviewNectar,
  onOpenNameStyle,
  onOpenThemeColor,
}: EditProfileFormColumnProps) {
  const { t } = useTranslation();
  const hoveredNameplateTone = useNameplateTextTone({
    nameplateId: hoveredShopNameplate?.id ?? null,
    imageUrl: hoveredShopNameplate
      ? hoveredShopNameplate.staticFrameSrc ||
        hoveredShopNameplate.staticImageUrl ||
        hoveredShopNameplate.webpUrl ||
        hoveredShopNameplate.animatedUrl ||
        hoveredShopNameplate.gifUrl ||
        hoveredShopNameplate.previewIcon ||
        null
      : null,
  });
  return (
    <div
      className={cn(
        'flex-1 min-h-0 md:flex-initial md:h-full bg-background/30 overflow-y-auto custom-scrollbar overflow-x-hidden space-y-4 flex-col',
        LAYOUT_DIALOG_SPACING.COMPACT_PANE_PADDING,
        activeViewMode === 'edit' || (activeViewMode !== 'widgets' && activeViewMode !== 'preview') ? 'flex' : 'hidden',
        activeViewMode !== 'widgets' ? 'md:flex' : 'md:hidden',
        'xl:flex',
        'w-full md:w-1/2 xl:w-[320px] 2xl:w-[360px]',
        'border-b-0 md:border-r border-border/60'
      )}
    >
      <div className="hidden md:flex xl:hidden items-center p-1 bg-muted/60 rounded-xl gap-1 border border-border/50 shrink-0">
        <button
          type="button"
          onClick={() => setActiveViewMode('edit')}
          className={cn(
            'flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
            activeViewMode !== 'widgets'
              ? 'bg-card text-foreground shadow-xs border border-border/80'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Pencil className="size-3.5" />
          <span>{t('Edit Profil')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveViewMode('widgets')}
          className={cn(
            'flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
            activeViewMode === 'widgets'
              ? 'bg-card text-foreground shadow-xs border border-border/80'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Layers className="size-3.5" />
          <span>{t('Widget & Tab')}</span>
        </button>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="text-2xs font-bold label-caps text-muted-foreground">
            {t('Nameplate')}
          </span>
          <div
            onClick={onOpenNameplate}
            onMouseEnter={onHoverNameplateEnter}
            onMouseLeave={onHoverNameplateLeave}
            className={cn(
              'border border-border bg-muted/40 hover:border-primary/70 flex items-center justify-between cursor-pointer group transition-all relative overflow-hidden',
              NAMEPLATE_LAYOUT.SIZES.strip.containerClass,
              NAMEPLATE_LAYOUT.SIZES.strip.paddingClass,
            )}
            style={NAMEPLATE_LAYOUT.ASPECT_STYLE}
            title={
              hoveredShopNameplate
                ? t('Contoh Toko: {{name}}', { name: hoveredShopNameplate.name })
                : t('Change Nameplate')
            }
          >
            {hoveredShopNameplate && (
              <NameplateRenderer
                nameplateId={hoveredShopNameplate.id}
                imageUrl={
                  hoveredShopNameplate.animatedUrl ||
                  hoveredShopNameplate.gifUrl ||
                  hoveredShopNameplate.previewIcon
                }
                webpUrl={hoveredShopNameplate.webpUrl}
                staticUrl={
                  hoveredShopNameplate.staticFrameSrc || hoveredShopNameplate.staticImageUrl
                }
                preferWebp={false}
                playMode="always-once"
              />
            )}
            <div
              className={cn(
                'flex items-center justify-start relative z-10 pointer-events-none',
                NAMEPLATE_LAYOUT.SIZES.strip.gapClass,
              )}
            >
              <AnticeilAvatarMannequin
                size={NAMEPLATE_LAYOUT.SIZES.strip.avatarMannequinSize}
                statusDot
                statusColor="hsl(var(--status-offline))"
              />
              {hoveredShopNameplate ? (
                <span
                  className={cn(
                    NAMEPLATE_LAYOUT.SIZES.strip.nameClass,
                    'min-w-0 truncate',
                    getNameplateTextClassName(hoveredNameplateTone),
                  )}
                >
                  {hoveredShopNameplate.name}
                </span>
              ) : profileNameplate && profileNameplate !== 'none' ? (
                <span
                  className={cn(
                    NAMEPLATE_LAYOUT.SIZES.strip.nameClass,
                    'text-foreground',
                  )}
                >
                  {NAMEPLATES_LIST.find((n) => n.id === profileNameplate)?.name || profileNameplate}
                </span>
              ) : (
                <div
                  className={cn(
                    NAMEPLATE_LAYOUT.SIZES.strip.skeletonClass,
                    'rounded-full bg-muted-foreground/25',
                  )}
                />
              )}
            </div>

            <div className="size-7 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center border border-border group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all relative z-10">
              <Plus className="size-4" />
            </div>
          </div>
        </div>

        <EditProfileAvatarSection
          avatarInputRef={avatarInputRef}
          compressAndLoadImage={compressAndLoadImage}
          setProfileAvatarUrl={setProfileAvatarUrl}
          onSelectImage={onSelectImage}
          activeAvatar={activeAvatar}
          currentUserName={currentUserName}
          onOpenAvatarDecoration={onOpenAvatarDecoration}
          onHoverDecorationEnter={onHoverDecorationEnter}
          onHoverDecorationLeave={onHoverDecorationLeave}
          hoveredShopDecorationName={hoveredShopDecorationName}
          effectiveDecoration={effectiveDecoration}
          t={t}
        />

        <div className="space-y-1.5">
          <span className="text-2xs font-bold label-caps text-muted-foreground">
            {t('Banner Color & Image')}
          </span>
          <input
            type="file"
            ref={bannerInputRef}
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                compressAndLoadImage(file, 800, 300, (dataUrl) => {
                  setProfileBannerUrl(dataUrl);
                  toast.success(t('Foto banner dipilih!'));
                });
              }
            }}
          />
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={profileBannerColor}
              onChange={(e) => setProfileBannerColor(e.target.value)}
              className="size-8 rounded-lg border border-border cursor-pointer bg-transparent"
            />
            <input
              type="text"
              value={profileBannerColor}
              onChange={(e) => setProfileBannerColor(e.target.value)}
              className="w-20 text-xs p-1.5 rounded-lg border border-border/80 bg-card text-foreground font-mono"
            />
            <Button
              size="sm"
              variant="tealOutline"
              onClick={() => onSelectImage('banner')}
              className="flex-1 text-xs h-8 font-semibold cursor-pointer"
            >
              <ImageIcon className="size-3.5 mr-1" />
              {t('Pilih Banner')}
            </Button>
            {profileBannerUrl && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setProfileBannerUrl(null)}
                className="h-8 px-2 text-destructive hover:bg-destructive/10"
                title={t('Hapus Gambar Banner')}
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-2xs font-bold label-caps text-muted-foreground">
            {t('Profile Effect & Frame')}
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenProfileEffect}
              onMouseEnter={onHoverEffectEnter}
              onMouseLeave={onHoverEffectLeave}
              title={
                hoveredShopEffectName
                  ? t('Contoh Toko: {{name}}', { name: hoveredShopEffectName })
                  : t('Change Profile Effect')
              }
              className="relative aspect-square rounded-xl bg-muted/40 border border-border hover:border-primary/70 p-2 flex items-center justify-center overflow-hidden transition-all cursor-pointer group"
            >
              <div className="opacity-85 group-hover:opacity-100 transition-opacity">
                <ProfilePopupSkeleton size="xs" effectId={effectiveProfileEffect} />
              </div>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div className="size-7 rounded-full bg-background/90 border border-border text-foreground flex items-center justify-center shadow-md group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                  <Plus className="size-4" />
                </div>
              </div>
              {(hoveredShopEffectName || (profileEffect && profileEffect !== 'none')) && (
                <span className="absolute bottom-1.5 inset-x-1.5 text-3xs font-bold text-center text-primary bg-background/90 border border-primary/30 rounded-full px-1.5 py-0.5 truncate z-20">
                  {hoveredShopEffectName ||
                    EFFECT_OPTIONS.find((e) => e.id === profileEffect)?.label ||
                    profileEffect}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenProfileFrame}
              onMouseEnter={onHoverFrameEnter}
              onMouseLeave={onHoverFrameLeave}
              title={
                hoveredShopFrameName
                  ? t('Contoh Toko: {{name}}', { name: hoveredShopFrameName })
                  : t('Change Profile Frame')
              }
              className="relative aspect-square rounded-xl bg-muted/40 border border-border hover:border-primary/70 p-2 flex items-center justify-center overflow-hidden transition-all cursor-pointer group"
            >
              <div className="opacity-85 group-hover:opacity-100 transition-opacity">
                <ProfilePopupSkeleton
                  size="xs"
                  frameId={effectiveProfileFrame}
                  frameClassName={
                    !effectiveProfileFrame || effectiveProfileFrame === 'none'
                      ? 'border border-dashed border-border/80'
                      : undefined
                  }
                />
              </div>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div className="size-7 rounded-full bg-background/90 border border-border text-foreground flex items-center justify-center shadow-md group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                  <Plus className="size-4" />
                </div>
              </div>
              {(hoveredShopFrameName || (profileFrame && profileFrame !== 'none')) && (
                <span className="absolute bottom-1.5 inset-x-1.5 text-3xs font-bold text-center text-primary bg-background/90 border border-primary/30 rounded-full px-1.5 py-0.5 truncate z-20">
                  {hoveredShopFrameName ||
                    FRAME_OPTIONS.find((f) => f.id === profileFrame)?.label ||
                    profileFrame}
                </span>
              )}
            </button>
          </div>
        </div>

        <NectarLockedSection
          currentUserName={currentUserName}
          displayNameStyle={displayNameStyle}
          appTheme={appTheme}
          themePrimary={themePrimary}
          themeAccent={themeAccent}
          profileBannerColor={profileBannerColor}
          profileBannerUrl={profileBannerUrl}
          profileAvatarUrl={profileAvatarUrl}
          onNectarCta={onNectarCta}
          onPreviewNectar={onPreviewNectar}
          onOpenNameStyle={onOpenNameStyle}
          onOpenThemeColor={onOpenThemeColor}
          onSelectImage={onSelectImage}
        />

        <Button
          type="button"
          onClick={onNectarCta}
          className="w-full h-9 rounded-xl font-bold text-xs bg-gradient-to-r from-primary via-tier-nectar to-tier-nectar-end hover:opacity-95 text-tier-nectar-foreground shadow-lg cursor-pointer flex items-center justify-center gap-1.5 transition-all hover:scale-[1.02]"
        >
          <Zap className="size-4 fill-current" />
          <span>{t('Get Nectar')}</span>
        </Button>
      </div>
    </div>
  );
}

export type { EditProfileFormColumnProps };
