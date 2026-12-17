import {
  Loader2,
  Megaphone,
  Radio,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
  SettingsListCard,
  SettingsListRow,
  SettingsSearchInput,
  SettingsSectionTitle,
  SettingsSelectContent,
  SettingsSelectTrigger,
} from '@/shared/ui/settings-ui';
import { Select, SelectItem, SelectValue } from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils';
import type { ColonyChannel } from '@/core/types';
import type { FollowedChannelItem } from '@/shared/webhooks';
import type { TranslateFn } from '../integrations-shared.ts';

interface FollowedChannelsListProps {
  colonyId?: string;
  followed: FollowedChannelItem[];
  filteredFollowed: FollowedChannelItem[];
  isLoading: boolean;
  query: string;
  setQuery: (value: string) => void;
  channels: ColonyChannel[];
  busyRows: Record<string, 'update' | 'test' | 'delete'>;
  onReload: () => void;
  onUpdateFollow: (item: FollowedChannelItem, payload: any) => void;
  onTestFollow: (item: FollowedChannelItem) => void;
  onRequestUnfollow: (item: FollowedChannelItem) => void;
  t: TranslateFn;
}

export function FollowedChannelsList({
  colonyId,
  followed,
  filteredFollowed,
  isLoading,
  query,
  setQuery,
  channels,
  busyRows,
  onReload,
  onUpdateFollow,
  onTestFollow,
  onRequestUnfollow,
  t,
}: FollowedChannelsListProps) {
  return (
        <div className="space-y-2">
          <SettingsSectionTitle
            title={t('Daftar Saluran Diikuti')}
            badge={<SettingsBadge tone="default">{followed.length}</SettingsBadge>}
            action={
              <SettingsButton
                size="icon-sm"
                variant="ghost"
                onClick={() => {
                  onReload();
                }}
                disabled={isLoading || !colonyId}
                aria-label={t('Muat ulang daftar saluran diikuti')}
                title={t('Muat ulang')}
              >
                <RefreshCw className={cn('size-3.5', isLoading && 'animate-spin')} />
              </SettingsButton>
            }
          />

          {followed.length > 4 && (
            <SettingsSearchInput
              value={query}
              onValueChange={setQuery}
              placeholder={t('Cari saluran diikuti...')}
            />
          )}

          {isLoading && followed.length === 0 ? (
            <SettingsCard
              padding="sm"
              className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground"
            >
              <Loader2 className="size-3.5 animate-spin" />
              <span>{t('Memuat daftar saluran...')}</span>
            </SettingsCard>
          ) : followed.length === 0 ? (
            <SettingsEmptyState
              icon={<Radio className="size-4" />}
              title={t('Belum ada saluran pengumuman yang diikuti.')}
              description={t(
                'Ikuti saluran pengumuman dari Colony lain untuk menerima pembaruan otomatis di saluran ini.',
              )}
            />
          ) : filteredFollowed.length === 0 ? (
            <SettingsCard
              padding="sm"
              className="text-xs text-muted-foreground text-center py-6"
            >
              {t('Tidak ada saluran yang cocok dengan pencarian.')}
            </SettingsCard>
          ) : (
            <SettingsListCard>
              {filteredFollowed.map((item) => {
                const isEnabled = item.enabled !== false;
                const rowAction = busyRows[item.id];
                const isRowBusy = Boolean(rowAction);
                const lastDeliveredAt = formatFollowTimestamp(item.lastDeliveredAt);

                return (
                  <SettingsListRow
                    key={item.id}
                    className="p-3 gap-3 flex-col sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Megaphone className="size-3.5 text-muted-foreground shrink-0" />
                        <span className="text-xs font-bold text-foreground truncate">
                          #{item.sourceChannelName}
                        </span>
                        <SettingsBadge tone={isEnabled ? 'success' : 'default'}>
                          {isEnabled ? t('Aktif') : t('Dijeda')}
                        </SettingsBadge>
                        {typeof item.deliveryCount === 'number' && (
                          <SettingsBadge tone="default">
                            {t('{{count}} terkirim', { count: item.deliveryCount })}
                          </SettingsBadge>
                        )}
                      </div>
                      <div className="text-2xs text-muted-foreground truncate">
                        {item.sourceColonyName} → #{item.targetChannelName || item.targetChannelId}
                        {lastDeliveredAt ? ` • ${lastDeliveredAt}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {channels.length > 0 && (
                        <div className="w-36">
                          <Select
                            value={item.targetChannelId}
                            onValueChange={(value) => {
                              const target = channels.find((c) => c.id === value);
                              onUpdateFollow(item, {
                                targetChannelId: value,
                                targetChannelName: target?.name,
                              });
                            }}
                            disabled={isRowBusy}
                          >
                            <SettingsSelectTrigger className="h-8 text-2xs">
                              <SelectValue />
                            </SettingsSelectTrigger>
                            <SettingsSelectContent>
                              {channels.map((c) => (
                                <SelectItem key={c.id} value={c.id} className="text-xs">
                                  #{c.name}
                                </SelectItem>
                              ))}
                            </SettingsSelectContent>
                          </Select>
                        </div>
                      )}

                      <SettingsButton
                        size="xs"
                        variant="outline"
                        disabled={!isEnabled || isRowBusy}
                        onClick={() => onTestFollow(item)}
                        title={t('Kirim pesan uji penerusan pengumuman sekarang')}
                      >
                        {rowAction === 'test' ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Send className="size-3" />
                        )}
                        <span>{t('Test')}</span>
                      </SettingsButton>

                      <Switch
                        checked={isEnabled}
                        disabled={isRowBusy}
                        onCheckedChange={(checked) =>
                          onUpdateFollow(item, { enabled: checked })
                        }
                        aria-label={t('Aktifkan penerusan saluran')}
                      />

                      <SettingsButton
                        size="icon-sm"
                        variant="ghost"
                        disabled={isRowBusy}
                        onClick={() => onRequestUnfollow(item)}
                        className="hover:text-destructive hover:border-destructive/40 shrink-0"
                        aria-label={t('Unfollow')}
                        title={t('Unfollow')}
                      >
                        {rowAction === 'delete' ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                      </SettingsButton>
                    </div>
                  </SettingsListRow>
                );
              })}
            </SettingsListCard>
          )}
        </div>

  );
}

function formatFollowTimestamp(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}