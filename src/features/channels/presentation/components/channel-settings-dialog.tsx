import { useState, useEffect, useMemo } from 'react';
import { Trash2, Hash, Shield, Volume2, MessagesSquare, Columns3, Megaphone, Podcast, UserPlus, Webhook } from 'lucide-react';
import { TwoPaneSettingsDialog, SettingsNavGroup } from '@/shared/ui/two-pane-settings-dialog';
import { FloatingSaveBar } from '@/shared/ui/floating-save-bar';
import { useTranslation } from '@/core/i18n/index';
import {
  type Colony,
  type ColonyChannel,
  type CommunityCustomRole,
  type ColonyMember,
} from '@/features/chat/domain/entities/chat-types';
import type { ColonyCategory } from '@/features/channels/data/datasources/categories-api';
import { ChannelOverviewTab } from '@/features/channels/presentation/components/channel-settings/channel-overview-tab';
import { ChannelPermissionsTab } from '@/features/channels/presentation/components/channel-settings/channel-permissions-tab';
import { ChannelInvitesTab } from '@/features/channels/presentation/components/channel-settings/channel-invites-tab';
import { ChannelIntegrationsTab } from '@/features/channels/presentation/components/channel-settings/channel-integrations-tab';
import { useChannelSettingsForm } from '@/features/channels/presentation/components/channel-settings/use-channel-settings-form';

interface ChannelSettingsDialogProps {
  channel: ColonyChannel | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateChannel: (channelId: string, updates: Partial<ColonyChannel>) => Promise<void>;
  onDeleteChannel: (channel: ColonyChannel) => void;
  onOpenWebhooks?: (channelId: string) => void;
  categories?: ColonyCategory[];
  roles?: CommunityCustomRole[];
  members?: ColonyMember[];
  activeColony?: Colony | null;
  channels?: ColonyChannel[];
}

type SettingsTab = 'overview' | 'permissions' | 'invites' | 'integrations';

export function ChannelSettingsDialog({
  channel,
  isOpen,
  onClose,
  onUpdateChannel,
  onDeleteChannel,
  onOpenWebhooks: _onOpenWebhooks,
  categories = [],
  roles = [],
  members = [],
  activeColony,
  channels = [],
}: ChannelSettingsDialogProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTab>('overview');

  useEffect(() => {
    if (channel && isOpen) {
      setActiveTab('overview');
    }
  }, [channel?.id, isOpen]);

  const {
    name,
    setName,
    groupAvatar,
    setGroupAvatar,
    channelType,
    setChannelType,
    categoryId,
    setCategoryId,
    topic,
    setTopic,
    slowmode,
    setSlowmode,
    contentVisibility,
    setContentVisibility,
    isAnnouncement,
    setIsAnnouncement,
    defaultAutoArchiveDuration,
    setDefaultAutoArchiveDuration,
    userLimit,
    setUserLimit,
    bitrate,
    setBitrate,
    isSubmitting,
    hasChanges,
    handleReset,
    handleSave,
  } = useChannelSettingsForm({
    channel,
    isOpen,
    categories,
    onUpdateChannel,
    t,
  });

  const isAnnouncementCh = Boolean(channel?.type === 'announcement' || channel?.isAnnouncement);

  const channelTypeLabel =
    channel?.type === 'voice'
      ? t('VOICE CHANNELS')
      : channel?.type === 'forum'
      ? t('FORUM CHANNELS')
      : channel?.type === 'kanban'
      ? t('KANBAN BOARDS')
      : isAnnouncementCh
      ? t('ANNOUNCEMENT CHANNELS')
      : channel?.type === 'stage'
      ? t('STAGE CHANNELS')
      : t('TEXT CHANNELS');

  const channelTitle = channel?.name
    ? isAnnouncementCh
      ? `📢 ${channel.name}`
      : `# ${channel.name}`
    : t('Pengaturan Channel');

  const channelGroups: SettingsNavGroup[] = useMemo(
    () => [
      {
        key: 'CHANNEL_SETTINGS',
        title: channelTitle,
        items: [
          {
            id: 'overview',
            label: t('Overview'),
            icon:
              channel?.type === 'voice' ? (
                <Volume2 className="w-4 h-4 shrink-0" />
              ) : channel?.type === 'forum' ? (
                <MessagesSquare className="w-4 h-4 shrink-0" />
              ) : channel?.type === 'kanban' ? (
                <Columns3 className="w-4 h-4 shrink-0" />
              ) : isAnnouncementCh ? (
                <Megaphone className="w-4 h-4 shrink-0" />
              ) : channel?.type === 'stage' ? (
                <Podcast className="w-4 h-4 shrink-0" />
              ) : (
                <Hash className="w-4 h-4 shrink-0" />
              ),
          },
          {
            id: 'permissions',
            label: t('Permissions'),
            icon: <Shield className="w-4 h-4 shrink-0" />,
          },
          {
            id: 'invites',
            label: t('Invites'),
            icon: <UserPlus className="w-4 h-4 shrink-0" />,
          },
          {
            id: 'integrations',
            label: t('Integrations'),
            icon: <Webhook className="w-4 h-4 shrink-0" />,
          },
        ],
      },
    ],
    [channel?.name, channel?.type, channel?.isAnnouncement, isAnnouncementCh, channelTitle, t],
  );

  if (!channel || !isOpen) return null;

  return (
    <TwoPaneSettingsDialog
      open={isOpen}
      onOpenChange={(open) => !open && onClose()}
      title={t('Pengaturan Channel')}
      groups={channelGroups}
      activeSection={activeTab}
      onSectionChange={(id) => setActiveTab(id as SettingsTab)}
      initialMobileView="menu"
      sidebarHeader={
        <div className="flex items-center gap-2.5 p-2 rounded-xl bg-sidebar-accent/50 border border-sidebar-border">
          <div className="size-8 rounded-[10px] bg-sidebar-accent border border-sidebar-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-semibold text-xs text-foreground">
            {channel.type === 'voice' ? (
              <Volume2 className="w-4 h-4 text-muted-foreground" />
            ) : channel.type === 'forum' ? (
              <MessagesSquare className="w-4 h-4 text-muted-foreground" />
            ) : channel.type === 'kanban' ? (
              <Columns3 className="w-4 h-4 text-muted-foreground" />
            ) : isAnnouncementCh ? (
              <Megaphone className="w-4 h-4 text-muted-foreground" />
            ) : channel.type === 'stage' ? (
              <Podcast className="w-4 h-4 text-muted-foreground" />
            ) : (
              <Hash className="w-4 h-4 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground truncate">
              {channel.name}
            </div>
            <div className="text-xss text-muted-foreground truncate uppercase font-semibold">
              {channelTypeLabel}
            </div>
          </div>
        </div>
      }
      footerAction={
        <button
          type="button"
          onClick={() => {
            onClose();
            onDeleteChannel(channel);
          }}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer group"
        >
          <span>{t('Hapus Channel')}</span>
          <Trash2 className="w-3.5 h-3.5 text-destructive/80 group-hover:text-destructive shrink-0" />
        </button>
      }
      saveBar={
        <FloatingSaveBar
          open={hasChanges && activeTab === 'overview'}
          onReset={handleReset}
          onSave={handleSave}
          isSaving={isSubmitting}
        />
      }
    >
      <div className="w-full space-y-6">
        {activeTab === 'overview' && (
          <ChannelOverviewTab
            channel={channel}
            name={name}
            setName={setName}
            groupAvatar={groupAvatar}
            setGroupAvatar={setGroupAvatar}
            channelType={channelType}
            setChannelType={setChannelType}
            categoryId={categoryId}
            setCategoryId={setCategoryId}
            categories={categories}
            topic={topic}
            setTopic={setTopic}
            slowmode={slowmode}
            setSlowmode={setSlowmode}
            contentVisibility={contentVisibility}
            setContentVisibility={setContentVisibility}
            isAnnouncement={isAnnouncement}
            setIsAnnouncement={setIsAnnouncement}
            defaultAutoArchiveDuration={defaultAutoArchiveDuration}
            setDefaultAutoArchiveDuration={setDefaultAutoArchiveDuration}
            userLimit={userLimit}
            setUserLimit={setUserLimit}
            bitrate={bitrate}
            setBitrate={setBitrate}
            boostTier={activeColony?.boostTier || 0}
          />
        )}

        {/* Permissions Tab */}
        {activeTab === 'permissions' && (
          <ChannelPermissionsTab
            channel={channel}
            roles={roles}
            members={members}
            onUpdateChannel={onUpdateChannel}
            t={t}
          />
        )}

        {/* Invites Tab (Discord 1:1 Parity) */}
        {activeTab === 'invites' && (
          <ChannelInvitesTab
            channel={channel}
            activeColony={activeColony}
            members={members}
          />
        )}

        {/* Integrations Tab (Discord 1:1 Parity) */}
        {activeTab === 'integrations' && (
          <ChannelIntegrationsTab
            channel={channel}
            activeColony={activeColony}
            channels={channels}
          />
        )}
      </div>
    </TwoPaneSettingsDialog>
  );
}
