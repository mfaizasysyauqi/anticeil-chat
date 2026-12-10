import type { ComponentProps, RefObject } from 'react';
import { toast } from 'sonner';
import { Gamepad2, Image as ImageIcon, Layers, Pencil, Plus, Trash2, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnticeilAvatarMannequin } from '@/components/ui/anticeil-avatar-mannequin';
import { ProfilePopupSkeleton } from '@/components/ui/profile-popup-skeleton';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/lib/utils';
import { LAYOUT_DIALOG_SPACING } from '@/lib/layout-constants';
import { NAMEPLATES_LIST } from '../data/nameplates';
import { FRAME_OPTIONS, EFFECT_OPTIONS } from '../data/profile-constants';
import { AvatarDecorationRenderer } from './avatar-decoration-renderer';
import { NameplateRenderer } from './nameplate-renderer';
import { NectarLockedSection } from './nectar-locked-section';

type ViewMode = 'edit' | 'preview' | 'widgets';

export interface EditProfileFormColumnProps {
  activeViewMode: ViewMode;
  setActiveViewMode: (mode: ViewMode) => void;
  profileNameplate: string | null;
  onOpenNameplate: () => void;
  avatarInputRef: RefObject<HTMLInputElement | null>;
  bannerInputRef: RefObject<HTMLInputElement | null>;
  compressAndLoadImage: (
    file: File,
    maxWidth: number,
    maxHeight: number,
    onLoad: (dataUrl: string) => void,
  ) => void | Promise<void>;
  setProfileAvatarUrl: (url: string) => void;
  setProfileBannerUrl: (url: string | null) => void;
  setProfileBannerColor: (color: string) => void;
  profileBannerColor: string;
  profileBannerUrl: string | null;
  profileAvatarUrl: string | null;
  activeAvatar: string | null;
  currentUserName: string;
  onSelectImage: (mode: 'avatar' | 'banner') => void;
  onOpenAvatarDecoration: () => void;
  onHoverDecorationEnter: () => void;
  onHoverDecorationLeave: () => void;
  hoveredShopDecorationName: string | null;
  effectiveDecoration: string | null;
  onOpenProfileEffect: () => void;
  onOpenProfileFrame: () => void;
  profileEffect: string | null;
  profileFrame: string | null;
  displayNameStyle: ComponentProps<typeof NectarLockedSection>['displayNameStyle'];
  appTheme: string;
  themePrimary: string | null;
  themeAccent: string | null;
  onNectarCta: () => void;
  onPreviewNectar: () => void;
  onOpenNameStyle: () => void;
  onOpenThemeColor: (target: 'primary' | 'accent') => void;
}

export function EditProfileFormColumn({
  activeViewMode,
  setActiveViewMode,
  profileNameplate,
  onOpenNameplate,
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
          <Pencil className="w-3.5 h-3.5" />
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
          <Layers className="w-3.5 h-3.5" />
          <span>{t('Widget & Tab')}</span>
        </button>
      </div>

      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Nameplate')}
          </span>
          <div
            onClick={onOpenNameplate}
            className="h-14 rounded-xl border border-border bg-muted/40 hover:border-primary/70 px-4 flex items-center justify-between cursor-pointer group transition-all relative overflow-hidden"
            title={t('Change Nameplate')}
          >
            {profileNameplate && profileNameplate !== 'none' && (
              <NameplateRenderer nameplateId={profileNameplate} />
            )}

            <div className="flex items-center gap-3 relative z-10 pointer-events-none">
              <div className="size-8 rounded-full bg-secondary border border-border flex items-center justify-center relative">
                <Gamepad2 className="w-4 h-4 text-muted-foreground" />
                <div className="absolute bottom-0 right-0 size-2 rounded-full bg-status-offline border border-card" />
              </div>
              {profileNameplate && profileNameplate !== 'none' ? (
                <span className="font-bold text-xs text-scrim-foreground drop-shadow-sm">
                  {NAMEPLATES_LIST.find((n) => n.id === profileNameplate)?.name || profileNameplate}
                </span>
              ) : (
                <div className="w-24 sm:w-32 h-3 rounded-full bg-muted-foreground/25" />
              )}
            </div>

            <div className="size-7 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center border border-border group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all relative z-10">
              <Plus className="w-4 h-4" />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Avatar & Decoration')}
          </span>
          <input
            type="file"
            ref={avatarInputRef}
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                compressAndLoadImage(file, 256, 256, (dataUrl) => {
                  setProfileAvatarUrl(dataUrl);
                  toast.success(t('Foto avatar dipilih!'));
                });
              }
            }}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <div
              onClick={() => onSelectImage('avatar')}
              className="aspect-square rounded-xl border border-border bg-muted/40 hover:border-primary/70 flex items-center justify-center cursor-pointer group relative transition-all"
              title={t('Pilih Avatar')}
            >
              <div className="size-16 sm:size-18 rounded-full overflow-hidden border border-border/80 bg-muted/40 flex items-center justify-center text-xl shadow-inner relative group-hover:scale-105 transition-transform">
                {activeAvatar ? (
                  <img
                    src={activeAvatar}
                    alt="Avatar"
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="size-full flex items-center justify-center bg-sidebar-primary/20 text-sidebar-primary font-bold text-base select-none">
                    {currentUserName ? currentUserName.slice(0, 2).toUpperCase() : 'U'}
                  </div>
                )}
              </div>
            </div>

            <div
              onClick={onOpenAvatarDecoration}
              onMouseEnter={onHoverDecorationEnter}
              onMouseLeave={onHoverDecorationLeave}
              className="aspect-square rounded-xl border border-border bg-muted/40 hover:border-primary/70 flex items-center justify-center cursor-pointer group relative transition-all"
              title={hoveredShopDecorationName ? t('Contoh Toko: {{name}}', { name: hoveredShopDecorationName }) : t('Pilih Dekorasi Avatar')}
            >
              <div className="relative size-16 sm:size-18 rounded-full flex items-center justify-center">
                {effectiveDecoration && effectiveDecoration !== 'none' ? (
                  <>
                    <div className="size-full rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden">
                      <AnticeilAvatarMannequin
                        size="md"
                        statusDot={false}
                        className="size-full"
                      />
                    </div>
                    <AvatarDecorationRenderer decorationId={effectiveDecoration} />
                  </>
                ) : (
                  <div className="relative size-full rounded-full flex items-center justify-center">
                    <div className="size-full rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden">
                      <AnticeilAvatarMannequin
                        size="md"
                        statusDot={false}
                        className="size-full"
                      />
                    </div>

                    <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                      <div className="size-7 rounded-full bg-secondary border border-border text-secondary-foreground flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                        <Plus className="w-4 h-4" />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {hoveredShopDecorationName && (
                <div className="absolute bottom-1.5 inset-x-2 text-center pointer-events-none z-30">
                  <span className="text-xss font-bold text-scrim-foreground bg-scrim/90 px-2 py-0.5 rounded-full border border-scrim-border truncate inline-block max-w-[90%] shadow-xs animate-in fade-in zoom-in-95 duration-150">
                    {hoveredShopDecorationName}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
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
              <ImageIcon className="w-3.5 h-3.5 mr-1" />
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
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Profile Effect & Frame')}
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenProfileEffect}
              title={t('Change Profile Effect')}
              className="relative aspect-square rounded-xl bg-muted/40 border border-border hover:border-primary/70 p-2 flex items-center justify-center overflow-hidden transition-all cursor-pointer group"
            >
              <div className="opacity-85 group-hover:opacity-100 transition-opacity">
                <ProfilePopupSkeleton size="xs" effectId={profileEffect} />
              </div>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div className="size-7 rounded-full bg-background/90 border border-border text-foreground flex items-center justify-center shadow-md group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                  <Plus className="w-4 h-4" />
                </div>
              </div>
              {profileEffect && profileEffect !== 'none' && (
                <span className="absolute bottom-1.5 inset-x-1.5 text-[9px] font-bold text-center text-primary bg-background/90 border border-primary/30 rounded-full px-1.5 py-0.5 truncate z-20">
                  {EFFECT_OPTIONS.find((e) => e.id === profileEffect)?.label || profileEffect}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenProfileFrame}
              title={t('Change Profile Frame')}
              className="relative aspect-square rounded-xl bg-muted/40 border border-border hover:border-primary/70 p-2 flex items-center justify-center overflow-hidden transition-all cursor-pointer group"
            >
              <div className="opacity-85 group-hover:opacity-100 transition-opacity">
                <ProfilePopupSkeleton
                  size="xs"
                  frameId={profileFrame}
                  frameClassName={
                    !profileFrame || profileFrame === 'none'
                      ? 'border border-dashed border-border/80'
                      : undefined
                  }
                />
              </div>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div className="size-7 rounded-full bg-background/90 border border-border text-foreground flex items-center justify-center shadow-md group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                  <Plus className="w-4 h-4" />
                </div>
              </div>
              {profileFrame && profileFrame !== 'none' && (
                <span className="absolute bottom-1.5 inset-x-1.5 text-[9px] font-bold text-center text-primary bg-background/90 border border-primary/30 rounded-full px-1.5 py-0.5 truncate z-20">
                  {FRAME_OPTIONS.find((f) => f.id === profileFrame)?.label || profileFrame}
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
          <Zap className="w-4 h-4 fill-current" />
          <span>{t('Get Nectar')}</span>
        </Button>
      </div>
    </div>
  );
}
