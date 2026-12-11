import { useEffect, useState } from 'react';
import { Activity as ActivityIcon, CheckCircle2, ExternalLink } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { sanitizeHref } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { UserProfileWidgets } from '@/features/profile/data/datasources/profile-api';
import {
  gamesAppsApi,
  type LiveActivityPresence,
  type UserConnectionItem,
} from '@/features/user-settings/data/datasources/games-apps-api';
import { ProfileConnectorsSection } from '@/features/profile/presentation/components/profile-connectors-section';
import { PlatformLogo } from '@/features/user-settings/presentation/components/platform-logo';

export interface ProfileActivitySubtabProps {
  profileWidgets: UserProfileWidgets;
  persistWidgets: (newWidgets: UserProfileWidgets) => void;
  userConnections: UserConnectionItem[];
  onOpenConnectModal: (platform?: any) => void;
}

export function ProfileActivitySubtab({
  profileWidgets,
  persistWidgets,
  userConnections,
  onOpenConnectModal,
}: ProfileActivitySubtabProps) {
  const { t } = useTranslation();
  const [liveActivity, setLiveActivity] = useState<LiveActivityPresence | null>(null);

  useEffect(() => {
    let mounted = true;
    gamesAppsApi.getActiveActivity().then((act) => {
      if (mounted) setLiveActivity(act);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const statusConnection = userConnections.find(
    (c) => c.displayStatus !== false && c.verified,
  );

  const resolvedActivity: LiveActivityPresence | null =
    liveActivity && liveActivity.title
      ? liveActivity
      : statusConnection
        ? {
            title: statusConnection.platformName,
            subtitle: `@${statusConnection.accountName}`,
            icon: statusConnection.icon,
            type: 'connection',
            profileUrl: statusConnection.profileUrl || null,
          }
        : null;

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Privacy Toggle */}
      <div className="flex items-center justify-between p-3.5 rounded-xl border border-border/80 bg-card">
        <div className="space-y-0.5 pr-3">
          <div className="text-xs font-bold text-foreground">
            {t('Tampilkan Aktivitas Saat Ini')}
          </div>
          <div className="text-2xs text-muted-foreground leading-snug">
            {t(
              'Tampilkan aplikasi yang sedang Anda jalankan atau layanan terhubung secara otomatis kepada teman Anda.'
            )}
          </div>
        </div>
        <Switch
          checked={profileWidgets.showActivity !== false}
          onCheckedChange={(checked) =>
            persistWidgets({ ...profileWidgets, showActivity: checked })
          }
        />
      </div>

      {/* Automatic Activity Card (from opened Applications / Connected Services) */}
      {resolvedActivity ? (
        <div className="p-4 rounded-xl border border-border/80 bg-card space-y-2 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-10 rounded-xl bg-sidebar-primary/15 border border-sidebar-primary/30 flex items-center justify-center text-xl text-sidebar-primary shrink-0 overflow-hidden">
                {resolvedActivity.icon &&
                (resolvedActivity.icon.startsWith('http') ||
                  resolvedActivity.icon.startsWith('/') ||
                  resolvedActivity.icon.startsWith('data:')) ? (
                  <img
                    src={resolvedActivity.icon}
                    alt={resolvedActivity.title}
                    className="w-6 h-6 object-contain rounded"
                  />
                ) : resolvedActivity.type === 'connection' ||
                  ['github'].includes(
                    (resolvedActivity.icon || '').toLowerCase()
                  ) ? (
                  <PlatformLogo
                    platformId={
                      (resolvedActivity.icon || resolvedActivity.title || '').toLowerCase()
                    }
                    className="w-5 h-5"
                  />
                ) : (
                  resolvedActivity.icon || '🚀'
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5 truncate">
                  <span className="truncate">{resolvedActivity.title}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-success-text shrink-0" />
                </div>
                <div className="text-2xs text-muted-foreground truncate">
                  {resolvedActivity.subtitle ||
                    (resolvedActivity.type === 'app'
                      ? t('Sedang berjalan di Applications')
                      : t('Layanan terhubung'))}
                </div>
              </div>
            </div>

            {sanitizeHref(resolvedActivity.profileUrl) && (
              <a
                href={sanitizeHref(resolvedActivity.profileUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-2xs text-primary hover:underline flex items-center gap-1 shrink-0"
              >
                <span>{t('Profil')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="p-5 rounded-2xl border border-border/70 bg-card text-center space-y-2.5 shadow-xs">
          <div className="size-10 rounded-2xl bg-secondary/80 flex items-center justify-center mx-auto text-sidebar-primary">
            <ActivityIcon className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xs font-bold text-foreground">
              {t('Belum ada aktivitas otomatis')}
            </h3>
            <p className="text-2xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
              {t(
                'Aktivitas muncul otomatis saat Anda membuka aplikasi di Applications / Voice Channel atau menghubungkan layanan terverifikasi di bawah.'
              )}
            </p>
          </div>
        </div>
      )}

      {/* Connectors Section */}
      <ProfileConnectorsSection
        userConnections={userConnections}
        onOpenConnectModal={onOpenConnectModal}
      />
    </div>
  );
}
