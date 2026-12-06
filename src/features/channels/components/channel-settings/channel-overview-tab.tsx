import React from 'react';
import { COLONY_LIMITS } from '@/core/types';
import {
  Hash,
  Volume2,
  MessagesSquare,
  Columns3,
  Megaphone,
  Podcast,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Eye,
  Smile,
  Info,
  Radio,
} from 'lucide-react';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';
import {
  SettingsPageHeader,
  SettingsField,
  SettingsInput,
  SettingsTextarea,
  SettingsSelectTrigger,
  SettingsSelectContent,
  SettingsChoiceCard,
  SettingsBanner,
  SettingsCard,
  SettingsButton,
} from '@/components/ui/settings-ui';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { GroupDmAvatar } from '@/features/colonies/components/colony-icon';
import type { ColonyChannel, ColonyChannelType } from '@/chat/chat-types';
import type { ColonyCategory } from '../../api/categories-api';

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

const SLOWMODE_OPTIONS = [
  { label: 'Off', value: 0 },
  { label: '5s', value: 5 },
  { label: '10s', value: 10 },
  { label: '15s', value: 15 },
  { label: '30s', value: 30 },
  { label: '1m', value: 60 },
  { label: '2m', value: 120 },
  { label: '5m', value: 300 },
  { label: '10m', value: 600 },
  { label: '15m', value: 900 },
  { label: '30m', value: 1800 },
  { label: '1h', value: 3600 },
  { label: '2h', value: 7200 },
  { label: '6h', value: 21600 },
];

const AUTO_ARCHIVE_OPTIONS = [
  { label: '1 Hour', value: 60 },
  { label: '24 Hours', value: 1440 },
  { label: '3 Days', value: 4320 },
  { label: '1 Week', value: 10080 },
];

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

      {/* Group DM Avatar Picker */}
      {isGroupDm && setGroupAvatar && (
        <SettingsCard padding="md" className="flex items-center gap-4">
          <GroupDmAvatar name={name} imageUrl={groupAvatar} size={64} />
          <div className="space-y-2 flex-1 min-w-0">
            <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              {t('Avatar Group DM')}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <label className="inline-flex items-center px-3 py-1.5 rounded-lg border border-primary/70 text-primary hover:border-primary hover:bg-primary/5 bg-transparent text-xs font-semibold cursor-pointer transition-colors">
                <span>{t('Ganti Foto')}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    if (file.size > 5 * 1024 * 1024) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setGroupAvatar(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              {groupAvatar && (
                <SettingsButton
                  variant="destructive"
                  size="sm"
                  onClick={() => setGroupAvatar('')}
                >
                  {t('Hapus Foto')}
                </SettingsButton>
              )}
            </div>
          </div>
        </SettingsCard>
      )}

      {/* 1. Channel Name */}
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

      {/* 1.2 Category Assignment & Channel Type */}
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

      {/* 2. Channel Topic */}
      <SettingsField label={t('Channel Topic')}>
        <div className="border border-border rounded-lg bg-transparent overflow-hidden focus-within:border-primary transition-colors">
          <div className="flex items-center justify-between p-1.5 border-b border-border/60 bg-transparent text-muted-foreground text-xs">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => insertMarkdown('**')}
                className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
                title={t('Bold')}
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown('*')}
                className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
                title={t('Italic')}
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown('__')}
                className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
                title={t('Underline')}
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown('~~')}
                className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
                title={t('Strikethrough')}
              >
                <Strikethrough className="w-3.5 h-3.5" />
              </button>
              <div className="w-px h-3.5 bg-border mx-1" />
              <button
                type="button"
                onClick={() => insertMarkdown('||')}
                className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer"
                title={t('Spoiler')}
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => insertMarkdown('✨')}
              className="p-1 rounded border border-transparent hover:border-border hover:text-foreground transition-colors cursor-pointer text-muted-foreground"
              title={t('Emoji / Sticker')}
            >
              <Smile className="w-3.5 h-3.5" />
            </button>
          </div>

          <SettingsTextarea
            id="channel-topic-textarea"
            rows={4}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder={t('Let everyone know how to use this channel!')}
            className="border-0 rounded-none leading-relaxed"
            maxLength={1024}
          />
        </div>
        <div className="flex justify-end">
          <span className="text-[10px] text-muted-foreground font-mono">
            {1024 - topic.length}
          </span>
        </div>
      </SettingsField>

      {/* ── Voice Channel Settings: BITRATE & USER LIMIT (Discord 1:1 Parity) ── */}
      {channelType === 'voice' && (
        <div className="space-y-6 pt-4 border-t border-border">
          {/* 1. Bitrate Slider */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {t('Bitrate')}
              </label>
              <span className="text-xs font-bold text-foreground font-mono">
                {Math.round((bitrate || 64000) / 1000)}kbps
              </span>
            </div>
            <div className="space-y-1">
              <input
                type="range"
                min={8}
                max={maxBitrateKbps}
                step={8}
                value={Math.round((bitrate || 64000) / 1000)}
                onChange={(e) => setBitrate?.(Number(e.target.value) * 1000)}
                className="w-full h-1.5 bg-transparent border border-border rounded-lg appearance-none cursor-pointer accent-primary"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                <span>8kbps</span>
                <span>{maxBitrateKbps}kbps</span>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {t(
                '8kbps - {{max}}kbps. Audio di atas 96kbps membutuhkan Colony Boost Level 1 (128kbps), Level 2 (256kbps), atau Level 3 (384kbps).',
                { max: `${maxBitrateKbps}kbps` }
              )}
            </p>
          </div>

          {/* 2. User Limit Slider */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {t('User Limit')}
              </label>
              <span className="text-xs font-bold text-foreground">
                {userLimit === 0
                  ? t('Default ({{count}} Pengguna)', { count: COLONY_LIMITS.MAX_VOICE_USERS })
                  : t('{{count}} Pengguna', { count: Math.min(userLimit, COLONY_LIMITS.MAX_VOICE_USERS) })}
              </span>
            </div>
            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={COLONY_LIMITS.MAX_VOICE_USERS}
                step={1}
                value={Math.min(userLimit || 0, COLONY_LIMITS.MAX_VOICE_USERS)}
                onChange={(e) => setUserLimit?.(Number(e.target.value))}
                className="w-full h-1.5 bg-transparent border border-border rounded-lg appearance-none cursor-pointer accent-primary"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>{t('Default (25)')}</span>
                <span>{COLONY_LIMITS.MAX_VOICE_USERS} {t('Pengguna')}</span>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {t(
                'Membatasi jumlah pengguna yang dapat terhubung ke saluran suara ini secara bersamaan (maksimal 25 pengguna untuk kestabilan WebRTC Mesh).'
              )}
            </p>
          </div>
        </div>
      )}

      {/* 3. Slowmode */}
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

      {/* 4. Content Visibility */}
      <div className="pt-2 border-t border-border/60">
        <SettingsField label={t('Content Visibility')}>
          <div className="space-y-2">
            {(
              [
                {
                  value: 'default',
                  title: t('Default'),
                  desc: t('Channel content is always visible.'),
                },
                {
                  value: 'spoiler',
                  title: t('Spoiler Channel'),
                  desc: t('Mark this channel as containing spoilers, so that plot twists, heavy topics, or other sensitive discussions are hidden until users choose to view.'),
                },
                {
                  value: 'nsfw',
                  title: t('Age-Restricted Channel'),
                  desc: t('Users will need to confirm they are of over the legal age to view in the content in this channel. Age-restricted channels are exempt from the explicit content filter.'),
                },
              ] as const
            ).map((opt) => {
              const isSelected = contentVisibility === opt.value;
              return (
                <SettingsChoiceCard
                  key={opt.value}
                  selected={isSelected}
                  onClick={() => setContentVisibility(opt.value)}
                  className="flex items-start gap-3"
                >
                  <div className="mt-0.5 flex items-center justify-center shrink-0">
                    <div
                      className={cn(
                        'size-4 rounded-full border flex items-center justify-center transition-colors bg-transparent',
                        isSelected ? 'border-primary' : 'border-border',
                      )}
                    >
                      {isSelected && <div className="size-2 rounded-full bg-primary" />}
                    </div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-foreground">{opt.title}</div>
                    <div className="text-[11px] text-muted-foreground leading-snug">{opt.desc}</div>
                  </div>
                </SettingsChoiceCard>
              );
            })}
          </div>
        </SettingsField>
      </div>

      {/* 5. Announcement Channel */}
      <div className="space-y-3 pt-4 border-t border-border/60">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5 flex-1 min-w-0">
            <div className="text-xs font-bold text-foreground">
              {t('Announcement Channel')}
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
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
          <span className="text-[11px]">
            {t('By creating an announcement channel, your colony profile will be visible to others outside your colony members. You can control Profile privacy in Colony Settings > Profile.')}
          </span>
        </SettingsBanner>
      </div>

      {/* 6. Hide After Inactivity */}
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

      {/* ── 7. Discord Authentic Subtle Footer Graphic ───────────────── */}
      <div className="pt-6 flex justify-center opacity-25 select-none pointer-events-none">
        <svg
          className="w-36 h-20 text-muted-foreground"
          viewBox="0 0 160 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Subtle audio gear / channel equipment silhouette */}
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
