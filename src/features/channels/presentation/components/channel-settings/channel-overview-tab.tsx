import React from 'react';
import { Hash, Volume2, MessagesSquare, Columns3, Megaphone, Podcast, Smile, Info } from 'lucide-react';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/shared/ui/select';
import {
  SettingsPageHeader,
  SettingsField,
  SettingsInput,
  SettingsSelectTrigger,
  SettingsSelectContent,
  SettingsBanner,
} from '@/shared/ui/settings-ui';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import type { ColonyChannel, ColonyChannelType } from '@/features/chat/domain/entities/chat-types';
import type { ColonyCategory } from '@/features/channels/data/datasources/categories-api';
import { GroupDmAvatarPicker } from '@/features/channels/presentation/components/channel-settings/overview/group-dm-avatar-picker';
import { ChannelTopicField } from '@/features/channels/presentation/components/channel-settings/overview/channel-topic-field';
import { VoiceChannelSettings } from '@/features/channels/presentation/components/channel-settings/overview/voice-channel-settings';
import { ContentVisibilityField } from '@/features/channels/presentation/components/channel-settings/overview/content-visibility-field';
import { AUTO_ARCHIVE_OPTIONS, SLOWMODE_OPTIONS } from '@/features/channels/presentation/components/channel-settings/overview/overview-options';

export interface ChannelOverviewTabProps {
  channel: ColonyChannel;
  name: string;
  setName: (name: string) => void;
  groupAvatar?: string;
  setGroupAvatar?: (avatar: string) => void;
  channelType: ColonyChannelType;
  setChannelType: (type: ColonyChannelType) => void;
  categoryId: string;
  setCategoryId: (id: string) => void;
  categories?: ColonyCategory[];
  topic: string;
  setTopic: React.Dispatch<React.SetStateAction<string>>;
  slowmode: number;
  setSlowmode: (val: number) => void;
  contentVisibility: 'default' | 'spoiler' | 'nsfw';
  setContentVisibility: (val: 'default' | 'spoiler' | 'nsfw') => void;
  isAnnouncement?: boolean;
  setIsAnnouncement?: (val: boolean) => void;
  defaultAutoArchiveDuration?: number;
  setDefaultAutoArchiveDuration?: (val: number) => void;
  userLimit?: number;
  setUserLimit?: (val: number) => void;
  bitrate?: number;
  setBitrate?: (val: number) => void;
  boostTier?: number;
}

export function ChannelOverviewTab({
  channel,
  name,
  setName,
  groupAvatar = '',
  setGroupAvatar,
  channelType,
  setChannelType,
  categoryId,
  setCategoryId,
  categories = [],
  topic,
  setTopic,
  slowmode,
  setSlowmode,
  contentVisibility,
  setContentVisibility,
  isAnnouncement = false,
  setIsAnnouncement,
  defaultAutoArchiveDuration = 4320,
  setDefaultAutoArchiveDuration,
  userLimit = 0,
  setUserLimit,
  bitrate = 64000,
  setBitrate,
  boostTier = 0,
}: ChannelOverviewTabProps) {
  const { t } = useTranslation();
  const maxBitrateKbps = boostTier >= 3 ? 384 : boostTier >= 2 ? 256 : boostTier >= 1 ? 128 : 96;

  const insertMarkdown = (prefix: string, suffix: string = prefix) => {
    const textarea = document.getElementById('channel-topic-textarea') as HTMLTextAreaElement | null;
    if (!textarea) {
      setTopic((prev) => prev + prefix + suffix);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = topic.substring(start, end);
    const replacement = prefix + (selectedText || 'text') + suffix;
    const nextTopic = topic.substring(0, start) + replacement + topic.substring(end);
    setTopic(nextTopic);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + (selectedText.length || 4));
    }, 10);
  };

  const isGroupDm = Boolean(channel?.isGroupDm || channel?.id?.startsWith('gdm-'));

  return (
    <div className="w-full space-y-6">
      <SettingsPageHeader title={t('Overview')} />

      {isGroupDm && setGroupAvatar && (
        <GroupDmAvatarPicker
          name={name}
          groupAvatar={groupAvatar}
          setGroupAvatar={setGroupAvatar}
          t={t}
        />
      )}

      <SettingsField label={t('Channel Name')}>
        <div className="relative flex items-center">
          <span className="absolute left-3.5 text-muted-foreground font-semibold pointer-events-none">
            {channelType === 'voice' ? (
              <Volume2 className="w-4 h-4" />
            ) : channelType === 'forum' ? (
              <MessagesSquare className="w-4 h-4" />
            ) : channelType === 'kanban' ? (
              <Columns3 className="w-4 h-4" />
            ) : channelType === 'announcement' ? (
              <Megaphone className="w-4 h-4" />
            ) : channelType === 'stage' ? (
              <Podcast className="w-4 h-4" />
            ) : (
              <Hash className="w-4 h-4" />
            )}
          </span>
          <SettingsInput
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={channel.name || 'new-channel'}
            className="h-10 pl-9 pr-10 text-sm font-medium"
          />
          <button
            type="button"
            onClick={() => insertMarkdown('🎉')}
            className="absolute right-3 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title={t('Emoji')}
          >
            <Smile className="w-4 h-4" />
          </button>
        </div>
      </SettingsField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <SettingsField
          label={t('Category')}
          hint={t('Kelompokkan saluran ini ke dalam kategori tertentu agar susunan colony lebih teratur.')}
        >
          <Select
            value={categoryId || 'none'}
            onValueChange={(val) => setCategoryId(val === 'none' ? '' : val)}
          >
            <SettingsSelectTrigger className="w-full h-10">
              <SelectValue placeholder={t('No Category')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              <SelectItem value="none" className="text-xs">
                {t('Tanpa Kategori (Root)')}
              </SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.id} value={cat.id} className="text-xs">
                  📁 {cat.name}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </SettingsField>

        <SettingsField
          label={t('Tipe Channel')}
          hint={t('Ubah format interaksi saluran sesuai kebutuhan diskusi colony.')}
        >
          <Select
            value={channelType}
            onValueChange={(val) => setChannelType(val as ColonyChannelType)}
          >
            <SettingsSelectTrigger className="w-full h-10">
              <SelectValue />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              <SelectItem value="text" className="text-xs">
                # {t('Text Channel')}
              </SelectItem>
              <SelectItem value="voice" className="text-xs">
                🔊 {t('Voice Channel')}
              </SelectItem>
              <SelectItem value="forum" className="text-xs">
                💬 {t('Forum Channel')}
              </SelectItem>
              <SelectItem value="announcement" className="text-xs">
                📢 {t('Announcement Channel')}
              </SelectItem>
              <SelectItem value="stage" className="text-xs">
                🎙️ {t('Stage Channel')}
              </SelectItem>
              <SelectItem value="kanban" className="text-xs">
                📋 {t('Kanban Board')}
              </SelectItem>
            </SettingsSelectContent>
          </Select>
        </SettingsField>
      </div>

      <ChannelTopicField
        topic={topic}
        setTopic={setTopic}
        insertMarkdown={insertMarkdown}
        t={t}
      />

      {channelType === 'voice' && (
        <VoiceChannelSettings
          bitrate={bitrate}
          setBitrate={setBitrate}
          userLimit={userLimit}
          setUserLimit={setUserLimit}
          maxBitrateKbps={maxBitrateKbps}
          t={t}
        />
      )}

      <div className="pt-2 border-t border-border/60">
        <SettingsField
          label={t('Slowmode')}
          hint={t('Members will be restricted to sending one message and creating one thread per this interval, unless they have the Bypass Slowmode permission.')}
        >
          <Select
            value={String(slowmode)}
            onValueChange={(val) => setSlowmode(Number(val))}
          >
            <SettingsSelectTrigger className="w-full h-10">
              <SelectValue placeholder={t('Off')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent className="max-h-60">
              {SLOWMODE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={String(opt.value)} className="text-xs">
                  {t(opt.label)}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </SettingsField>
      </div>

      <div className="pt-2 border-t border-border/60">
        <ContentVisibilityField
          contentVisibility={contentVisibility}
          setContentVisibility={setContentVisibility}
          t={t}
        />
      </div>

      <div className="space-y-3 pt-4 border-t border-border/60">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5 flex-1 min-w-0">
            <div className="text-xs font-bold text-foreground">
              {t('Announcement Channel')}
            </div>
            <p className="text-2xs text-muted-foreground leading-relaxed">
              {t('Users can follow this channel in their own colonies. Posts you "Publish" from this channel will appear in those colonies.')}{' '}
              <span className="text-primary hover:underline cursor-pointer">{t('Learn more.')}</span>
            </p>
          </div>
          {setIsAnnouncement && (
            <Switch
              checked={isAnnouncement}
              onCheckedChange={setIsAnnouncement}
              className="shrink-0 cursor-pointer"
            />
          )}
        </div>

        <SettingsBanner tone="info" icon={<Info className="w-4 h-4" />}>
          <span className="text-2xs">
            {t('By creating an announcement channel, your colony profile will be visible to others outside your colony members. You can control Profile privacy in Colony Settings > Profile.')}
          </span>
        </SettingsBanner>
      </div>

      <div className="pt-4 border-t border-border/60">
        <SettingsField
          label={t('Hide After Inactivity')}
          hint={t('New threads will not show in the channel list after being inactive for the specified duration.')}
        >
          <Select
            value={String(defaultAutoArchiveDuration)}
            onValueChange={(val) => setDefaultAutoArchiveDuration && setDefaultAutoArchiveDuration(Number(val))}
          >
            <SettingsSelectTrigger className="w-full h-10">
              <SelectValue placeholder={t('3 Days')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              {AUTO_ARCHIVE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={String(opt.value)} className="text-xs">
                  {t(opt.label)}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </SettingsField>
      </div>

      <div className="pt-6 flex justify-center opacity-25 select-none pointer-events-none">
        <svg
          className="w-36 h-20 text-muted-foreground"
          viewBox="0 0 160 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="20" y="25" width="45" height="35" rx="6" stroke="currentColor" strokeWidth="2" />
          <line x1="28" y1="35" x2="57" y2="35" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="28" y1="43" x2="48" y2="43" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="28" y1="51" x2="52" y2="51" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />

          <rect x="75" y="15" width="65" height="50" rx="8" stroke="currentColor" strokeWidth="2" />
          <circle cx="95" cy="35" r="8" stroke="currentColor" strokeWidth="2" />
          <line x1="95" y1="31" x2="95" y2="39" stroke="currentColor" strokeWidth="2" />
          <circle cx="120" cy="35" r="8" stroke="currentColor" strokeWidth="2" />
          <line x1="120" y1="31" x2="120" y2="39" stroke="currentColor" strokeWidth="2" />
          <rect x="85" y="52" width="45" height="4" rx="2" fill="currentColor" />
        </svg>
      </div>
    </div>
  );
}
