import type React from 'react';
import { Calendar, Crown, Gamepad2, Shield, Zap } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import type { LiveActivityPresence, UserConnectionItem } from '@/shared/api/user-settings/games-apps-api';
import { AvatarDecorationRenderer } from '@/shared/ui/avatar-decoration-renderer';
import { LiveActivityIcon } from '@/shared/ui/live-activity-icon';

interface PreviewNectarProfileCardProps {
  themePrimary: string;
  bannerColor: string;
  bannerUrl?: string | null;
  avatarDecoration: string;
  avatarUrl?: string | null;
  currentUserName: string;
  inlineStyles: React.CSSProperties;
  activeTab: 'board' | 'activity' | 'wishlist';
  setActiveTab: (tab: 'board' | 'activity' | 'wishlist') => void;
  liveActivity: LiveActivityPresence | null;
  connections: UserConnectionItem[];
  bioText?: string;
  t: (key: string, params?: Record<string, any>) => string;
}

export function PreviewNectarProfileCard({
  themePrimary,
  bannerColor,
  bannerUrl,
  avatarDecoration,
  avatarUrl,
  currentUserName,
  inlineStyles,
  activeTab,
  setActiveTab,
  liveActivity,
  connections,
  bioText,
  t,
}: PreviewNectarProfileCardProps) {
  return (
    <div
      className="md:col-span-8 p-6 flex flex-col items-center justify-center overflow-y-auto custom-scrollbar relative"
      style={{
        background: `radial-gradient(ellipse at top, color-mix(in srgb, ${themePrimary} 22%, transparent), var(--card) 70%)`,
      }}
    >
      {/* Live Profile Card Container */}
      <div
        className="rounded-2xl bg-card border border-border shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        style={PROFILE_CARD_LAYOUT.WIDTH_STYLE}
      >
        {/* Banner */}
        <div
          className={cn('bg-cover bg-center relative', PROFILE_CARD_LAYOUT.BANNER_HEIGHT_CLASS)}
          style={{
            backgroundColor: bannerColor,
            backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent pointer-events-none" />
        </div>

        {/* Profile Card Header with Avatar & Styled Display Name */}
        <div className="px-5 pb-4 -mt-10 relative z-10 space-y-3">
          <div className="flex items-end justify-between">
            {/* Avatar */}
            <div className="relative">
              <AvatarDecorationRenderer decorationId={avatarDecoration} />
              <div
                className="rounded-full border-4 border-card bg-muted overflow-hidden shadow-xl"
                style={{ width: PROFILE_CARD_LAYOUT.AVATAR_SIZE_PX, height: PROFILE_CARD_LAYOUT.AVATAR_SIZE_PX }}
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt={t('Avatar')} className="size-full object-cover" />
                ) : (
                  <div className="size-full flex items-center justify-center font-bold text-xl text-foreground">
                    {currentUserName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              {/* Status indicator */}
              <div className="absolute bottom-1 right-1 size-4 rounded-full bg-status-online border-2 border-card" />
            </div>

            {/* Badges */}
            <div className="flex items-center gap-1.5 bg-muted/60 border border-border px-2.5 py-1 rounded-full shadow-xs">
              <span title={t('Enterprise')}><Crown className="size-3.5 text-tier-royal-text" /></span>
              <span title={t('Nectar')}><Zap className="size-3.5 text-accent-pink-text fill-accent-pink" /></span>
              <span title={t('Verified')}><Shield className="size-3.5 text-success-text" /></span>
              <span title={t('Gamer')}><Gamepad2 className="size-3.5 text-accent-cyan-text" /></span>
            </div>
          </div>

          {/* Display Name & Username */}
          <div>
            <div
              className="text-xl font-black truncate leading-tight tracking-tight"
              style={inlineStyles}
            >
              {currentUserName}
            </div>
            <div className="text-xs text-muted-foreground font-mono mt-0.5">
              @{currentUserName.toLowerCase().replace(/\s+/g, '')}
            </div>
          </div>

          {/* Profile Tabs (Board, Activity, Wishlist) */}
          <div className="flex items-center gap-4 border-b border-border text-xs font-bold pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('board')}
              className={cn(
                'pb-2 border-b-2 transition-colors cursor-pointer',
                activeTab === 'board'
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t('Board')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('activity')}
              className={cn(
                'pb-2 border-b-2 transition-colors cursor-pointer',
                activeTab === 'activity'
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t('Activity')}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wishlist')}
              className={cn(
                'pb-2 border-b-2 transition-colors cursor-pointer',
                activeTab === 'wishlist'
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t('Wishlist')}
            </button>
          </div>

          {/* Tab Content */}
          <div className="pt-2 space-y-3">
            {activeTab === 'activity' ? (
              liveActivity?.title ? (
                <div className="p-3 rounded-xl bg-muted/40 border border-border flex items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="size-8 rounded-lg bg-primary/20 text-primary flex items-center justify-center shrink-0">
                      <LiveActivityIcon activity={liveActivity} className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-foreground truncate">
                        {liveActivity.title}
                      </div>
                      <div className="text-xss text-muted-foreground truncate">
                        {liveActivity.subtitle || t('Sedang aktif')}
                      </div>
                    </div>
                  </div>
                  <span className="text-xss text-success-text font-semibold shrink-0">{t('Aktif')}</span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-muted/30 border border-border/60 text-center text-2xs text-muted-foreground">
                  {t('Belum ada aktivitas game atau aplikasi yang sedang berjalan.')}
                </div>
              )
            ) : activeTab === 'wishlist' ? (
              <div className="p-3 rounded-xl bg-muted/30 border border-border/60 space-y-1.5 text-2xs text-muted-foreground">
                <div className="font-bold text-foreground">{t('Keuntungan Nectar')}</div>
                <div>• {t('Banner Profil HD, Frame & Efek Khusus')}</div>
                <div>• {t('Upload hingga 500MB & Video HD')}</div>
              </div>
            ) : null}

            {/* About Me */}
            {activeTab === 'board' && (
              <div className="space-y-1">
                <div className="text-xss font-bold label-caps text-muted-foreground">
                  {t('About Me')}
                </div>
                <p className="text-xs text-foreground leading-snug line-clamp-3">
                  {bioText || t('Belum ada bio yang ditulis.')}
                </p>
              </div>
            )}

            {/* Member Since & Connected platforms */}
            <div className="pt-2 border-t border-border flex items-center justify-between text-2xs text-muted-foreground font-medium">
              <div className="flex items-center gap-1.5">
                <Calendar className="size-3.5 text-muted-foreground" />
                <span>{t('Anggota Anticeil')}</span>
              </div>
              {connections.length > 0 && (
                <div className="flex items-center gap-2 text-foreground">
                  {connections.slice(0, 2).map((c) => (
                    <span key={c.id} className="text-success-text">
                      ● {c.platformName || c.accountName}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
