import {
  Info,
  Loader2,
  Plus,
  Radio,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import {
  SettingsBanner,
  SettingsButton,
  SettingsCard,
  SettingsField,
  SettingsSectionTitle,
  SettingsSelectContent,
  SettingsSelectTrigger,
} from '@/shared/ui/settings-ui';
import { ConfirmDialog, MediumDialog } from '@/shared/ui/dialog';
import { Select, SelectGroup, SelectItem, SelectLabel, SelectValue } from '@/shared/ui/select';
import type { ColonyChannel } from '@/core/types';
import type { FollowedChannelItem } from '@/shared/webhooks';
import type { TranslateFn } from '@/shared/modulith/colony-settings/presentation/components/tabs/integrations/integrations-shared.ts';
import { useFollowedChannelsDialog } from './followed-channels/use-followed-channels-dialog';
import { FollowedChannelsList } from './followed-channels/followed-channels-list';

export function FollowedChannelsDialog({
  isOpen,
  onOpenChange,
  colonyId,
  channels = [],
  defaultTargetChannelId,
  onChanged,
  t,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  colonyId?: string;
  channels?: ColonyChannel[];
  defaultTargetChannelId?: string;
  onChanged?: (items: FollowedChannelItem[]) => void;
  t: TranslateFn;
}) {
  const {
    followed,
    sources,
    selectedSourceId,
    setSelectedSourceId,
    selectedTargetId,
    setSelectedTargetId,
    isLoading,
    isFollowing,
    busyRows,
    pendingUnfollow,
    setPendingUnfollow,
    query,
    setQuery,
    sourceGroups,
    filteredFollowed,
    handleFollow,
    handleUpdateFollow,
    handleTestFollow,
    handleUnfollow,
    loadData,
  } = useFollowedChannelsDialog({
    isOpen,
    colonyId,
    channels,
    defaultTargetChannelId,
    onChanged,
    t,
  });
  return (
    <>
      <MediumDialog
        open={isOpen}
        onOpenChange={onOpenChange}
        icon={
          <span className="size-7 rounded-lg border border-border flex items-center justify-center text-primary shrink-0">
            <Radio className="size-4" />
          </span>
        }
        title={t('Channels Followed')}
        description={t(
          'Receive updates automatically from Announcement channels across colonies into your chosen channel.',
        )}
        bodyClassName="space-y-4"
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            <span className="text-2xs text-muted-foreground">
              {t('{{count}} saluran', { count: followed.length })}
              {' • '}
              {t('{{count}} aktif meneruskan', {
                count: followed.filter((f) => f.enabled !== false).length,
              })}
            </span>
            <SettingsButton variant="outline" onClick={() => onOpenChange(false)}>
              {t('Tutup')}
            </SettingsButton>
          </div>
        }
      >
        {!colonyId && (
          <SettingsBanner tone="warning" icon={<TriangleAlert className="size-4" />}>
            {t('Data Colony tidak tersedia. Buka dialog ini dari pengaturan Colony atau Saluran.')}
          </SettingsBanner>
        )}

        {colonyId && channels.length === 0 && (
          <SettingsBanner tone="info" icon={<Info className="size-4" />}>
            {t(
              'Colony ini belum memiliki saluran. Buat saluran terlebih dahulu untuk menerima pengumuman yang diikuti.',
            )}
          </SettingsBanner>
        )}

        {colonyId && channels.length > 0 && (
          <SettingsCard padding="sm" className="space-y-3">
            <SettingsSectionTitle
              title={t('Follow a Channel')}
              description={t('Pilih saluran pengumuman sumber dan saluran tujuan penerusan.')}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <SettingsField label={t('Saluran Sumber')}>
                <Select
                  value={selectedSourceId}
                  onValueChange={setSelectedSourceId}
                  disabled={isFollowing}
                >
                  <SettingsSelectTrigger>
                    <SelectValue placeholder={t('Pilih saluran sumber')} />
                  </SettingsSelectTrigger>
                  <SettingsSelectContent className="max-h-72">
                    {sourceGroups.length === 0 ? (
                      <SelectItem value="__none__" disabled className="text-xs text-muted-foreground">
                        {sources.length === 0
                          ? t('Belum ada saluran pengumuman lain')
                          : t('Semua saluran pengumuman sudah diikuti ke saluran tujuan ini.')}
                      </SelectItem>
                    ) : (
                      sourceGroups.map((group) => (
                        <SelectGroup key={group.colonyId}>
                          <SelectLabel className="text-2xs font-bold text-muted-foreground">
                            {group.colonyName}
                          </SelectLabel>
                          {group.items.map((src) => (
                            <SelectItem key={src.id} value={src.id} className="text-xs">
                              #{src.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ))
                    )}
                  </SettingsSelectContent>
                </Select>
              </SettingsField>

              <SettingsField label={t('Saluran Tujuan')}>
                <Select
                  value={selectedTargetId}
                  onValueChange={setSelectedTargetId}
                  disabled={isFollowing}
                >
                  <SettingsSelectTrigger>
                    <SelectValue placeholder={t('Saluran tujuan')} />
                  </SettingsSelectTrigger>
                  <SettingsSelectContent>
                    {channels.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="text-xs">
                        #{c.name}
                      </SelectItem>
                    ))}
                  </SettingsSelectContent>
                </Select>
              </SettingsField>
            </div>

            <div className="flex justify-end">
              <SettingsButton
                variant="primary"
                size="sm"
                disabled={
                  isFollowing ||
                  !selectedSourceId ||
                  selectedSourceId === '__none__' ||
                  !selectedTargetId
                }
                onClick={handleFollow}
              >
                {isFollowing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Plus className="size-3.5" />
                )}
                <span>{isFollowing ? t('Mengikuti...') : t('Follow Channel')}</span>
              </SettingsButton>
            </div>
          </SettingsCard>
        )}

        <FollowedChannelsList
          followed={followed}
          filteredFollowed={filteredFollowed}
          isLoading={isLoading}
          query={query}
          setQuery={setQuery}
          channels={channels}
          busyRows={busyRows}
          onReload={() => {
            loadData().catch(() => undefined);
          }}
          onUpdateFollow={handleUpdateFollow}
          onTestFollow={handleTestFollow}
          onRequestUnfollow={setPendingUnfollow}
          t={t}
        />
      </MediumDialog>

      <ConfirmDialog
        open={Boolean(pendingUnfollow)}
        onOpenChange={(open) => {
          if (!open) setPendingUnfollow(null);
        }}
        title={t('Berhenti Mengikuti Saluran')}
        description={t(
          'Pengumuman dari #{{channel}} tidak akan diteruskan lagi ke Colony ini.',
          { channel: pendingUnfollow?.sourceChannelName || '' },
        )}
        icon={<Trash2 className="size-4 text-destructive" />}
        confirmLabel={t('Unfollow')}
        cancelLabel={t('Batal')}
        isLoading={pendingUnfollow ? busyRows[pendingUnfollow.id] === 'delete' : false}
        onConfirm={() => {
          if (pendingUnfollow) handleUnfollow(pendingUnfollow);
        }}
        onClose={() => setPendingUnfollow(null)}
      />
    </>
  );
}
