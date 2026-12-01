import React, { useState, useEffect, useMemo } from 'react';
import {
  Hash,
  Volume2,
  MessagesSquare,
  Columns3,
  Megaphone,
  Podcast,
  Trash2,
  Shield,
  UserPlus,
  Webhook,
  Copy,
  Check,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TwoPaneSettingsDialog, SettingsNavGroup } from '@/components/ui/two-pane-settings-dialog';
import { FloatingSaveBar } from '@/components/ui/floating-save-bar';
import { useTranslation } from '@/core/i18n';
import {
  type Colony,
  type ColonyChannel,
  type ColonyChannelType,
  type CommunityCustomRole,
  type ColonyMember,
  resolveChannelType,
} from '@/chat/chat-types';
import type { ColonyCategory } from '../api/categories-api';
import { toast } from 'sonner';
import { ChannelOverviewTab } from './channel-settings/channel-overview-tab';
import { ChannelPermissionsTab } from './channel-settings/channel-permissions-tab';
import { ChannelInvitesTab } from './channel-settings/channel-invites-tab';
import { ChannelIntegrationsTab } from './channel-settings/channel-integrations-tab';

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
  onOpenWebhooks,
  categories = [],
  roles = [],
  members = [],
  activeColony,
  channels = [],
}: ChannelSettingsDialogProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTab>('overview');

  const isGroupDm = Boolean(channel?.isGroupDm || channel?.id?.startsWith('gdm-'));

  // Form State
  const [name, setName] = useState('');
  const [groupAvatar, setGroupAvatar] = useState('');
  const [channelType, setChannelType] = useState<ColonyChannelType>('text');
  const [categoryId, setCategoryId] = useState('');
  const [topic, setTopic] = useState('');
  const [slowmode, setSlowmode] = useState(0);
  const [contentVisibility, setContentVisibility] = useState<'default' | 'spoiler' | 'nsfw'>('default');
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [defaultAutoArchiveDuration, setDefaultAutoArchiveDuration] = useState(4320); // 3 Days
  const [userLimit, setUserLimit] = useState(0);
  const [bitrate, setBitrate] = useState(64000);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasCopiedInvite, setHasCopiedInvite] = useState(false);

  // Baseline state representing saved values to accurately detect changes
  const [baseline, setBaseline] = useState(() => ({
    name: channel ? (channel.name || '') : '',
    groupAvatar: channel ? (channel.avatar || (channel as any).iconUrl || '') : '',
    channelType: channel ? resolveChannelType(channel) : ('text' as ColonyChannelType),
    categoryId: channel ? (channel.categoryId || '') : '',
    topic: channel ? (channel.description || '') : '',
    slowmode: channel ? (channel.slowmode || 0) : 0,
    contentVisibility: channel ? (channel.contentVisibility || 'default') : ('default' as 'default' | 'spoiler' | 'nsfw'),
    isAnnouncement: channel ? Boolean(channel.isAnnouncement) : false,
    defaultAutoArchiveDuration: channel?.defaultAutoArchiveDuration ?? 4320,
    userLimit: channel?.userLimit ?? 0,
    bitrate: channel?.bitrate ?? 64000,
  }));

  // Sync state when channel changes or dialog opens
  useEffect(() => {
    if (channel && isOpen) {
      const initialType = resolveChannelType(channel);
      const initial = {
        name: channel.name || '',
        groupAvatar: channel.avatar || (channel as any).iconUrl || '',
        channelType: initialType,
        categoryId: channel.categoryId || '',
        topic: channel.description || '',
        slowmode: channel.slowmode || 0,
        contentVisibility: channel.contentVisibility || 'default',
        isAnnouncement: Boolean(channel.isAnnouncement),
        defaultAutoArchiveDuration: channel.defaultAutoArchiveDuration ?? 4320,
        userLimit: channel.userLimit ?? 0,
        bitrate: channel.bitrate ?? 64000,
      };
      setName(initial.name);
      setGroupAvatar(initial.groupAvatar);
      setChannelType(initial.channelType);
      setCategoryId(initial.categoryId);
      setTopic(initial.topic);
      setSlowmode(initial.slowmode);
      setContentVisibility(initial.contentVisibility);
      setIsAnnouncement(initial.isAnnouncement);
      setDefaultAutoArchiveDuration(initial.defaultAutoArchiveDuration);
      setUserLimit(initial.userLimit);
      setBitrate(initial.bitrate);
      setBaseline(initial);
      setActiveTab('overview');
    }
  }, [channel?.id, isOpen]);

  const hasChanges =
    name !== baseline.name ||
    groupAvatar !== baseline.groupAvatar ||
    channelType !== baseline.channelType ||
    categoryId !== baseline.categoryId ||
    topic !== baseline.topic ||
    slowmode !== baseline.slowmode ||
    contentVisibility !== baseline.contentVisibility ||
    isAnnouncement !== baseline.isAnnouncement ||
    defaultAutoArchiveDuration !== baseline.defaultAutoArchiveDuration ||
    userLimit !== baseline.userLimit ||
    bitrate !== baseline.bitrate;

  const handleReset = () => {
    setName(baseline.name);
    setGroupAvatar(baseline.groupAvatar);
    setChannelType(baseline.channelType);
    setCategoryId(baseline.categoryId);
    setTopic(baseline.topic);
    setSlowmode(baseline.slowmode);
    setContentVisibility(baseline.contentVisibility);
    setIsAnnouncement(baseline.isAnnouncement);
    setDefaultAutoArchiveDuration(baseline.defaultAutoArchiveDuration);
    setUserLimit(baseline.userLimit);
    setBitrate(baseline.bitrate);
  };

  const handleSave = async () => {
    if (!channel) return;
    if (!name.trim()) {
      toast.error(t('Nama channel tidak boleh kosong.'));
      return;
    }
    setIsSubmitting(true);
    try {
      const selectedCat = categories.find((c) => c.id === categoryId);
      const finalName =
        isGroupDm || channelType === 'voice'
          ? name.trim()
          : name.trim().toLowerCase().replace(/\s+/g, '-');
      const cleanTopic = topic.trim();
      const newSaved = {
        name: finalName,
        groupAvatar,
        channelType,
        categoryId,
        topic: cleanTopic,
        slowmode,
        contentVisibility,
        isAnnouncement,
        defaultAutoArchiveDuration,
        userLimit,
        bitrate,
      };

      await onUpdateChannel(channel.id, {
        name: newSaved.name,
        description: newSaved.topic,
        ...(isGroupDm
          ? {
              avatar: groupAvatar || '',
              iconUrl: groupAvatar || '',
            }
          : {}),
        type: newSaved.channelType,
        slowmode: newSaved.slowmode,
        contentVisibility: newSaved.contentVisibility,
        categoryId: newSaved.categoryId || undefined,
        categoryName: selectedCat ? selectedCat.name : undefined,
        isAnnouncement: newSaved.isAnnouncement,
        defaultAutoArchiveDuration: newSaved.defaultAutoArchiveDuration,
        userLimit: newSaved.userLimit,
        bitrate: newSaved.bitrate,
      });

      setName(finalName);
      setTopic(cleanTopic);
      setBaseline(newSaved);
    } catch {
      toast.error(t('Gagal menyimpan pengaturan channel.'));
    } finally {
      setIsSubmitting(false);
    }
  };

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
            <div className="text-[10px] text-muted-foreground truncate uppercase font-semibold">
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
      <div className="w-full space-y-6 pb-6">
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
