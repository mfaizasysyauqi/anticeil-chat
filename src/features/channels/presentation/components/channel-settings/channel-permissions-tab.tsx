import {
  Shield,
  User,
  Plus,
  Trash2,
  Users,
  Lock,
  ChevronDown,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsToggleCard,
  SettingsListCard,
  SettingsSearchInput,
  SettingsBadge,
} from '@/shared/ui/settings-ui';
import { FloatingSaveBar } from '@/shared/ui/floating-save-bar';
import { cn } from '@/shared/utils/index';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';
import type {
  ColonyChannel,
  CommunityCustomRole,
  ColonyMember,
} from '@/features/chat/domain/entities/chat-types';
import { useChannelPermissions } from '@/features/channels/presentation/components/channel-settings/permissions/use-channel-permissions';
import { PermissionRow } from '@/features/channels/presentation/components/channel-settings/permissions/permission-row';
import { AddPermissionTargetDialog } from '@/features/channels/presentation/components/channel-settings/permissions/add-permission-target-dialog';
import { PermissionsHelpDialog } from '@/features/channels/presentation/components/channel-settings/permissions/permissions-help-dialog';

export type { PermissionDefinition, PermissionCategory } from '@/features/channels/presentation/components/channel-settings/permissions/permission-definitions';

export interface ChannelPermissionsTabProps {
  channel: ColonyChannel;
  roles?: CommunityCustomRole[];
  members?: ColonyMember[];
  onUpdateChannel?: (channelId: string, updates: Partial<ColonyChannel>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChannelPermissionsTab({
  channel,
  roles = [],
  members = [],
  onUpdateChannel,
  t,
}: ChannelPermissionsTabProps) {
  const {
    isPrivate,
    overwrites,
    colonyRoles,
    selectedTargetId,
    setSelectedTargetId,
    isAddTargetOpen,
    setIsAddTargetOpen,
    isHelpOpen,
    setIsHelpOpen,
    isAdvancedOpen,
    setIsAdvancedOpen,
    searchQuery,
    setSearchQuery,
    isSaving,
    hasChanges,
    activeOverwrite,
    filteredCategories,
    getPermissionState,
    handleSetPermission,
    handleTogglePrivate,
    handleSavePermissions,
    handleResetPermissions,
    handleAddOverwrite,
    handleDeleteOverwrite,
  } = useChannelPermissions({ channel, roles, onUpdateChannel, t });

  return (
    <div className="space-y-6">
      <SettingsPageHeader
        title={t('Channel Permissions')}
        description={t('Use permissions to customize who can do what in this channel.')}
      />

      <SettingsToggleCard
        icon={<Lock className="w-4 h-4" />}
        title={t('Private Channel')}
        description={t('By making a channel private, only select members and roles will be able to view this channel.')}
        checked={isPrivate}
        onCheckedChange={handleTogglePrivate}
      />

      <div className="pt-2">
        <button
          type="button"
          onClick={() => setIsAdvancedOpen((prev) => !prev)}
          className="flex items-center gap-2 text-sm font-bold text-foreground hover:text-foreground/80 cursor-pointer select-none transition-colors"
        >
          <span>{t('Advanced permissions')}</span>
          <ChevronDown
            className={cn(
              'w-4 h-4 text-muted-foreground transition-transform duration-200',
              !isAdvancedOpen && '-rotate-90',
            )}
          />
        </button>
      </div>

      {isAdvancedOpen && (
        <div className="flex flex-col md:flex-row border border-border rounded-2xl bg-transparent overflow-hidden min-h-[500px]">
          <div className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-border p-3 flex flex-col justify-between bg-transparent">
            <div className="space-y-2">
              <div className="flex items-center justify-between px-2 pt-1 pb-1">
                <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('Roles/Members')}
                </span>
                <SettingsButton
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setIsAddTargetOpen(true)}
                  className="size-6 rounded-full"
                  title={t('Add Role or Member')}
                >
                  <Plus className="w-3.5 h-3.5" />
                </SettingsButton>
              </div>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setSelectedTargetId('@everyone')}
                  className={cn(
                    'w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs border transition-colors cursor-pointer text-left',
                    selectedTargetId === '@everyone'
                      ? 'border-primary text-primary font-bold bg-transparent'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border/70 font-semibold',
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Users className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">@everyone</span>
                  </div>
                </button>

                {overwrites
                  .filter((o) => o.id !== '@everyone')
                  .map((ow) => {
                    const isMember = ow.type === 'member';
                    const isSelected = selectedTargetId === ow.id;
                    return (
                      <div
                        key={ow.id}
                        onClick={() => setSelectedTargetId(ow.id)}
                        className={cn(
                          'w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs border transition-colors cursor-pointer text-left group',
                          isSelected
                            ? 'border-primary text-primary font-bold bg-transparent'
                            : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border/70 font-semibold',
                        )}
                      >
                        <div className="flex items-center gap-2 truncate">
                          {isMember ? (
                            <User className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <Shield className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="truncate">{ow.name || ow.id}</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteOverwrite(ow.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-destructive transition-opacity cursor-pointer"
                          title={t('Hapus Overwrite')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="pt-4 px-2">
              <button
                type="button"
                onClick={() => setIsHelpOpen(true)}
                className="text-xs text-primary hover:underline cursor-pointer transition-colors text-left font-medium"
              >
                {t('Need help with permissions?')}
              </button>
            </div>
          </div>

          <div className={cn('flex-1 space-y-6 overflow-y-auto custom-scrollbar', LAYOUT_DIALOG_SPACING.PANE_PADDING)}>
            <SettingsSearchInput
              value={searchQuery}
              onValueChange={setSearchQuery}
              placeholder={t('Search permissions')}
            />

            <div className="flex items-center justify-between pb-2 border-b border-border/60">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {t('Mengatur izin untuk')}:
                </span>
                <SettingsBadge tone="foreground">
                  {activeOverwrite.name || selectedTargetId}
                </SettingsBadge>
              </div>
              {selectedTargetId !== '@everyone' && (
                <SettingsButton
                  size="xs"
                  variant="destructive"
                  onClick={() => handleDeleteOverwrite(selectedTargetId)}
                >
                  <Trash2 className="w-3 h-3" />
                  {t('Hapus Izin Kustom')}
                </SettingsButton>
              )}
            </div>

            {filteredCategories.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {t('Tidak ada izin yang cocok dengan')} "{searchQuery}"
              </div>
            ) : (
              filteredCategories.map((category) => (
                <div key={category.title} className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {category.title}
                  </h3>
                  <SettingsListCard>
                    {category.permissions.map((perm) => (
                      <PermissionRow
                        key={perm.key}
                        perm={perm}
                        state={getPermissionState(perm.key)}
                        onChange={(s) => handleSetPermission(perm.key, s)}
                      />
                    ))}
                  </SettingsListCard>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <FloatingSaveBar
        open={hasChanges}
        onReset={handleResetPermissions}
        onSave={handleSavePermissions}
        isSaving={isSaving}
      />

      <AddPermissionTargetDialog
        isOpen={isAddTargetOpen}
        onOpenChange={setIsAddTargetOpen}
        colonyRoles={colonyRoles}
        members={members}
        onAddOverwrite={handleAddOverwrite}
        t={t}
      />

      <PermissionsHelpDialog
        isOpen={isHelpOpen}
        onOpenChange={setIsHelpOpen}
        t={t}
      />
    </div>
  );
}
