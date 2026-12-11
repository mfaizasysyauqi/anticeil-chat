import { Sparkles, Pencil, ExternalLink } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { PlatformLogo } from '@/features/user-settings/presentation/components/platform-logo';
import { resolveProfileThemeSurface } from '@/features/profile/data/profile-constants';
import { getContrastCssVars } from '@/features/profile/data/display-name-styles';
import type { UserConnectionItem } from '@/features/user-settings/data/datasources/games-apps-api';

interface ProfilePreviewDetailsProps {
  onNavigateSection?: (section: string) => void;
  profileBioText: string;
  setProfileBioText: (s: string) => void;
  isEditingBioText: boolean;
  setIsEditingBioText: (b: boolean) => void;
  memberSince?: string;
  visibleConnections: UserConnectionItem[];
  surface: ReturnType<typeof resolveProfileThemeSurface>;
}

export function ProfilePreviewDetails({
  onNavigateSection,
  profileBioText,
  setProfileBioText,
  isEditingBioText,
  setIsEditingBioText,
  memberSince,
  visibleConnections,
  surface,
}: ProfilePreviewDetailsProps) {
  const { t } = useTranslation();

  return (
    <>
      {/* Amp up your profile Promo banner */}
      <div className="mt-4 p-3 rounded-xl bg-sidebar-primary/10 border border-sidebar-primary/30 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Sparkles className="w-3.5 h-3.5 text-sidebar-primary" />
          <span>{t('Tingkatkan Tampilan Profil Anda')}</span>
        </div>
        <p className="text-2xs text-muted-foreground leading-relaxed">
          {t('Buka lencana profil khusus, tema kustom, banner animasi, dan avatar dinamis dengan Nectar.')}
        </p>
        <Button
          size="sm"
          variant="teal"
          onClick={() => {
            onNavigateSection?.('nitro');
            toast.success(t('Navigasi ke Nectar Showcase!'));
          }}
          className="w-full text-2xs h-7 font-bold cursor-pointer mt-1"
        >
          {t('Dapatkan Nectar')}
        </Button>
      </div>

      {/* Bio / About me preview */}
      <div
        className="mt-4 pt-3 border-t border-border/60 space-y-2"
        style={surface.isCustomGradient ? getContrastCssVars(surface.isLightBioZone) : undefined}
      >
        <div className="flex items-center justify-between text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          <span>{t('Tentang Saya')}</span>
          <Pencil
            className="w-3 h-3 hover:text-sidebar-primary cursor-pointer transition-colors"
            onClick={() => setIsEditingBioText(true)}
          />
        </div>
        {isEditingBioText ? (
          <textarea
            value={profileBioText}
            onChange={(e) => setProfileBioText(e.target.value)}
            onBlur={() => setIsEditingBioText(false)}
            rows={2}
            autoFocus
            placeholder={t('Tulis sesuatu tentang diri Anda...')}
            className="w-full text-xs text-foreground bg-secondary/80 p-2 rounded-lg border border-sidebar-primary focus:outline-none resize-none"
          />
        ) : (
          <p
            onClick={() => setIsEditingBioText(true)}
            className={cn(
              'text-xs cursor-pointer transition-colors',
              profileBioText
                ? 'text-muted-foreground hover:text-foreground'
                : 'text-muted-foreground/60 italic hover:text-sidebar-primary',
            )}
            title={t('Klik untuk mengubah bio')}
          >
            {profileBioText || t('(Belum ada bio - klik untuk menambahkan)')}
          </p>
        )}
      </div>

      {/* Member Since & Connections (lower gradient zone) */}
      <div
        className="space-y-3"
        style={surface.isCustomGradient ? getContrastCssVars(surface.isLightLowerBody) : undefined}
      >
      <div className="mt-3 pt-3 border-t border-border/40 space-y-1">
        <div className="text-xss font-bold uppercase tracking-wider text-muted-foreground">
          {t('Anggota Sejak')}
        </div>
        <div className="text-xs text-foreground font-medium">
          {memberSince || t('17 Nov 2026')}
        </div>
      </div>

      {/* Connections (Real connected accounts from user-settings) */}
      {visibleConnections.length > 0 ? (
        <div className="mt-3 pt-3 border-t border-border/40 space-y-1.5">
          <div className="text-xss font-bold uppercase tracking-wider text-muted-foreground">
            {t('Konektor')}
          </div>
          <div className="space-y-1.5">
            {visibleConnections.map((conn) => (
              <div
                key={conn.id || conn.platformId}
                className="flex items-center gap-2 p-2 rounded-lg bg-secondary/80 border border-border/60"
              >
                <div className="size-6 rounded-md bg-secondary border border-border/60 flex items-center justify-center shrink-0">
                  <PlatformLogo platformId={conn.platformId || conn.icon || 'github'} className="w-3.5 h-3.5" />
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-xs font-semibold text-foreground truncate">
                    {conn.accountName}
                  </span>
                  <span className="text-xss text-muted-foreground truncate">
                    {conn.platformName}
                  </span>
                </div>
                <ExternalLink className="w-3 h-3 text-muted-foreground shrink-0" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-3 pt-3 border-t border-border/40 space-y-1">
          <div className="text-xss font-bold uppercase tracking-wider text-muted-foreground">
            {t('Konektor')}
          </div>
          <p className="text-2xs text-muted-foreground/60 italic">
            {t('Belum ada akun eksternal yang dihubungkan.')}
          </p>
        </div>
      )}
      </div>
    </>
  );
}
