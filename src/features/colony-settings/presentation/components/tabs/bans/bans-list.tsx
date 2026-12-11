import {
  Ban,
} from 'lucide-react';
import {
  SettingsButton,
  SettingsListCard,
  SettingsListRow,
  SettingsEmptyState,
} from '@/shared/ui/settings-ui';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { ColonyBan } from '@/features/chat/domain/entities/chat-types';

interface BansListProps {
  filteredBans: ColonyBan[];
  searchQuery: string;
  onRevokeBan: (ban: ColonyBan) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function BansList({
  filteredBans,
  searchQuery,
  onRevokeBan,
  t,
}: BansListProps) {
  return (
    <>
      {filteredBans.length === 0 ? (
        <SettingsEmptyState
          icon={<Ban className="w-5 h-5" />}
          title={searchQuery ? t('No Bans Found') : t('No Bans')}
          description={
            searchQuery
              ? t('Tidak ada pengguna diblokir yang cocok dengan "{{query}}".', { query: searchQuery })
              : t("You haven't banned anybody... but if and when you must, do not hesitate!")
          }
          className="min-h-[320px] flex flex-col items-center justify-center"
        />
      ) : (
        <SettingsListCard>
          {filteredBans.map((ban) => (
            <SettingsListRow
              key={ban.id}
              interactive
              className="flex-col sm:flex-row sm:items-center items-start"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-full border border-destructive/50 bg-transparent flex items-center justify-center shrink-0 text-destructive">
                  <Ban className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <DisplayNameText
                      name={ban.userName}
                      userId={ban.userId}
                      className="text-xs font-bold text-foreground truncate"
                    />
                    <span className="text-xss text-muted-foreground font-mono">
                      {t('ID: {{id}}', { id: ban.userId })}
                    </span>
                  </div>
                  <p className="text-2xs text-muted-foreground truncate mt-0.5">
                    <span className="font-semibold text-foreground/80">
                      {t('Reason')}:
                    </span>{' '}
                    {ban.reason || t('Melanggar aturan komunitas')}
                    {ban.bannedByName && ` • ${t('oleh')} ${ban.bannedByName}`}
                  </p>
                </div>
              </div>

              <SettingsButton
                size="sm"
                variant="destructive"
                onClick={() => onRevokeBan(ban)}
                className="shrink-0"
              >
                {t('Revoke Ban')}
              </SettingsButton>
            </SettingsListRow>
          ))}
        </SettingsListCard>
      )}
    </>
  );
}
