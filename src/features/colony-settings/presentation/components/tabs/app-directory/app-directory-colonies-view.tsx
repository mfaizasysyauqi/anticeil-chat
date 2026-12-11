import { Compass, Users, RefreshCw } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
} from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

interface AppDirectoryColoniesViewProps {
  activeColonyId: string;
  discoverColonies: Colony[];
  isLoadingDiscover: boolean;
  joiningColonyId: string | null;
  onJoinColony: (colony: Colony) => void;
  onReload: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AppDirectoryColoniesView({
  activeColonyId,
  discoverColonies,
  isLoadingDiscover,
  joiningColonyId,
  onJoinColony,
  onReload,
  t,
}: AppDirectoryColoniesViewProps) {
  return (
    <div className="p-6 space-y-6">
      <SettingsPageHeader
        className="border-b border-border pb-5"
        icon={<Compass className="w-5 h-5 text-primary" />}
        title={t('Discover Public Colonies')}
        description={t('Jelajahi Colony publik yang terdaftar dan ikuti pengumuman atau bergabung ke komunitas baru.')}
        actions={
          <SettingsButton
            variant="outline"
            size="sm"
            onClick={onReload}
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isLoadingDiscover && 'animate-spin')} />
            <span>{t('Muat Ulang')}</span>
          </SettingsButton>
        }
      />

      {isLoadingDiscover ? (
        <div className="text-xs text-muted-foreground py-8 text-center">{t('Memuat Colony publik...')}</div>
      ) : discoverColonies.length === 0 ? (
        <SettingsEmptyState
          className="py-16"
          icon={<Compass className="w-6 h-6" />}
          title={t('Belum Ada Colony Publik Lain')}
          description={t('Colony yang disetel ke mode publik di Pengaturan Akses akan tampil di sini.')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {discoverColonies.map((c) => (
            <SettingsCard key={c.id} padding="md" className="flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-foreground truncate">{c.name}</span>
                  <SettingsBadge tone="default">
                    <Users className="w-3 h-3" />
                    {c.membersCount ?? 1}
                  </SettingsBadge>
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {c.description || t('Komunitas Colony Anticeil')}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border/60">
                <span className="text-2xs font-mono text-muted-foreground truncate">
                  {c.customInviteVanity ? `.gg/${c.customInviteVanity}` : c.inviteCode || c.id}
                </span>
                <SettingsButton
                  size="xs"
                  variant={c.id === activeColonyId ? 'success' : 'primary'}
                  disabled={c.id === activeColonyId || joiningColonyId === c.id}
                  onClick={() => onJoinColony(c)}
                >
                  {c.id === activeColonyId
                    ? t('Colony Aktif')
                    : joiningColonyId === c.id
                    ? t('Bergabung...')
                    : t('Gabung')}
                </SettingsButton>
              </div>
            </SettingsCard>
          ))}
        </div>
      )}
    </div>
  );
}
