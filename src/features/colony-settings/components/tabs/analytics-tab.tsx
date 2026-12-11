import React from 'react';
import {
  Send,
  Sparkles,
} from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import {
  SettingsButton,
  SettingsCard,
  SettingsFormDropdown,
  SettingsListCard,
  SettingsListRow,
  SettingsPageHeader,
  SettingsSectionTitle,
} from '@/shared/ui/settings-ui';
import { ColonyWidgetSection } from './analytics/colony-widget-section';
import { AnalyticsOverviewCards } from './analytics/analytics-overview-cards';
import { useAnalyticsTab } from './analytics/use-analytics-tab';
import type {
  Colony,
  ColonyStats,
  ColonyChannel,
  ColonyMember,
} from '@/chat/chat-types';

interface AnalyticsTabProps {
  activeColony: Colony;
  serverStats: ColonyStats | null;
  setServerStats: React.Dispatch<React.SetStateAction<ColonyStats | null>>;
  channels: ColonyChannel[];
  members: ColonyMember[];
  onUpdateColony?: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AnalyticsTab({
  activeColony,
  serverStats,
  setServerStats,
  channels,
  members,
  onUpdateColony,
  onClose,
  t,
}: AnalyticsTabProps) {
  const {
    colonyChannels,
    textChannels,
    voiceChannels,
    sendWelcomeMessage,
    setSendWelcomeMessage,
    replyWelcomeSticker,
    setReplyWelcomeSticker,
    sendBoostMessage,
    setSendBoostMessage,
    sendSetupTips,
    setSendSetupTips,
    systemChannelId,
    setSystemChannelId,
    activityFeedEnabled,
    setActivityFeedEnabled,
    defaultNotifications,
    setDefaultNotifications,
    afkChannelId,
    setAfkChannelId,
    afkTimeout,
    setAfkTimeout,
    widgetEnabled,
    setWidgetEnabled,
    isSaving,
    isTestingMsg,
    widgetIframeSnippet,
    widgetApiUrl,
    handleSave,
    handleSendTestSystemMessage,
  } = useAnalyticsTab({
    activeColony,
    channels,
    onUpdateColony,
    onClose,
    t,
  });
  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <SettingsPageHeader
        title={t('Engagement')}
        description={t('Manage settings that help keep your colony active.')}
      />

      {/* SECTION 1: SYSTEM MESSAGES */}
      <div className="space-y-4">
        <SettingsSectionTitle
          title={t('System Messages')}
          description={t('Configure system event messages sent to your colony.')}
        />

        <SettingsListCard>
          <SettingsListRow className="py-3">
            <span className="text-xs text-foreground font-medium">
              {t('Send a random welcome message when someone joins this colony.')}
            </span>
            <Switch
              checked={sendWelcomeMessage}
              onCheckedChange={setSendWelcomeMessage}
            />
          </SettingsListRow>

          <SettingsListRow className="py-3">
            <span className="text-xs text-foreground font-medium">
              {t('Prompt members to reply to welcome messages with a sticker.')}
            </span>
            <Switch
              checked={replyWelcomeSticker}
              onCheckedChange={setReplyWelcomeSticker}
            />
          </SettingsListRow>

          <SettingsListRow className="py-3">
            <span className="text-xs text-foreground font-medium">
              {t('Send a message when someone boosts this colony.')}
            </span>
            <Switch
              checked={sendBoostMessage}
              onCheckedChange={setSendBoostMessage}
            />
          </SettingsListRow>

          <SettingsListRow className="py-3">
            <span className="text-xs text-foreground font-medium">
              {t('Send helpful tips for colony setup.')}
            </span>
            <Switch
              checked={sendSetupTips}
              onCheckedChange={setSendSetupTips}
            />
          </SettingsListRow>
        </SettingsListCard>

        {/* System Messages Channel Dropdown + Test Dispatch */}
        <div className="pt-1 space-y-2.5">
          <SettingsFormDropdown
            label={t('System Messages Channel')}
            description={t('This is the channel we send system event messages to.')}
            value={systemChannelId}
            onChange={(val) => setSystemChannelId(val)}
            options={
              textChannels.length > 0
                ? textChannels.map((ch) => ({
                    value: ch.id,
                    label: `# ${ch.name}${ch.description ? ` — ${ch.description}` : ''}`,
                  }))
                : [{ value: '', label: '# general' }]
            }
          />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-2xs text-muted-foreground mr-1">
              {t('Uji kirim ke saluran ini:')}
            </span>
            {(
              [
                { kind: 'welcome', label: t('Pesan Sambutan') },
                { kind: 'boost', label: t('Pesan Boost') },
                { kind: 'tips', label: t('Tips Pengaturan') },
              ] as const
            ).map((btn) => (
              <SettingsButton
                key={btn.kind}
                variant="outline"
                size="xs"
                disabled={Boolean(isTestingMsg)}
                onClick={() => void handleSendTestSystemMessage(btn.kind)}
                className="h-7 gap-1.5 text-2xs"
              >
                {btn.kind === 'boost' ? (
                  <Sparkles className="w-3 h-3 text-accent-pink-text" />
                ) : (
                  <Send className="w-3 h-3 text-primary" />
                )}
                <span>{btn.label}</span>
              </SettingsButton>
            ))}
          </div>
        </div>
      </div>

      <div className="border-b border-border/60 my-6" />

      {/* SECTION 2: ACTIVITY FEED SETTINGS */}
      <div className="space-y-3">
        <SettingsSectionTitle
          title={t('Activity Feed Settings')}
          description={t(
            'Shows a feed of activity from games and connected apps in this colony.',
          )}
        />

        <SettingsCard padding="md" className="flex items-center justify-between gap-4">
          <span className="text-xs text-foreground font-medium">
            {t('Display Activity Feed in this colony')}
          </span>
          <Switch
            checked={activityFeedEnabled}
            onCheckedChange={setActivityFeedEnabled}
          />
        </SettingsCard>
      </div>

      <div className="border-b border-border/60 my-6" />

      {/* SECTION 3: DEFAULT NOTIFICATION SETTINGS */}
      <div className="space-y-3">
        <SettingsSectionTitle
          title={t('Default Notification Settings')}
          description={t(
            'This will determine whether members who have not explicitly set their notification settings receive a notification for every message sent in this colony or not.',
          )}
        />

        <SettingsCard padding="md" className="space-y-3">
          {/* Option 1: All Messages */}
          <label className="flex items-center gap-3 cursor-pointer group">
            <div
              onClick={() => setDefaultNotifications('all')}
              className="size-4 rounded-full border border-border flex items-center justify-center group-hover:border-foreground"
            >
              {defaultNotifications === 'all' && (
                <div className="size-2 rounded-full bg-primary" />
              )}
            </div>
            <span
              onClick={() => setDefaultNotifications('all')}
              className="text-xs font-semibold text-foreground"
            >
              {t('All Messages')}
            </span>
          </label>

          {/* Option 2: Only @mentions */}
          <div className="space-y-1">
            <label className="flex items-center gap-3 cursor-pointer group">
              <div
                onClick={() => setDefaultNotifications('mentions')}
                className="size-4 rounded-full border border-border flex items-center justify-center group-hover:border-foreground"
              >
                {defaultNotifications === 'mentions' && (
                  <div className="size-2 rounded-full bg-primary" />
                )}
              </div>
              <span
                onClick={() => setDefaultNotifications('mentions')}
                className="text-xs font-semibold text-foreground"
              >
                {t('Only @mentions')}
              </span>
            </label>
            <p className="text-2xs text-muted-foreground pl-7">
              {t(
                'We highly recommend setting this to only @mentions for a Community Colony.',
              )}
            </p>
          </div>
        </SettingsCard>
      </div>

      <div className="border-b border-border/60 my-6" />

      {/* SECTION 4: INACTIVE CHANNEL & INACTIVE TIMEOUT */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Inactive Channel */}
          <SettingsFormDropdown
            label={t('Inactive Channel')}
            value={afkChannelId}
            onChange={(val) => setAfkChannelId(val)}
            options={[
              { value: 'none', label: t('No Inactive Channel') },
              ...voiceChannels.map((vc) => ({
                value: vc.id,
                label: `🔊 ${vc.name}`,
              })),
            ]}
          />

          {/* Inactive Timeout */}
          <SettingsFormDropdown
            label={t('Inactive Timeout')}
            value={String(afkTimeout)}
            onChange={(val) => setAfkTimeout(Number(val))}
            options={[
              { value: '60', label: t('1 minute') },
              { value: '300', label: t('5 minutes') },
              { value: '900', label: t('15 minutes') },
              { value: '1800', label: t('30 minutes') },
              { value: '3600', label: t('1 hour') },
            ]}
          />
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed pt-1">
          {t(
            'Automatically move members to this channel and mute them when they have been idle for longer than the inactive timeout.',
          )}
        </p>
        {voiceChannels.length === 0 && (
          <p className="text-2xs text-warning-text">
            {t('Belum ada saluran suara di colony ini. Buat saluran suara terlebih dahulu untuk mengaktifkan pemindahan AFK otomatis.')}
          </p>
        )}
      </div>

      <div className="border-b border-border/50 my-6" />

      {/* SECTION 5: COLONY WIDGET */}
      <ColonyWidgetSection
        widgetEnabled={widgetEnabled}
        setWidgetEnabled={setWidgetEnabled}
        activeColonyId={activeColony.id}
        widgetApiUrl={widgetApiUrl}
        widgetIframeSnippet={widgetIframeSnippet}
        t={t}
      />

      <div className="border-b border-border/50 my-6" />

      <AnalyticsOverviewCards
        activeColony={activeColony}
        serverStats={serverStats}
        setServerStats={setServerStats}
        colonyChannels={colonyChannels}
        members={members}
        t={t}
      />

      {/* Action Footer Buttons */}
      <div className="pt-4 flex items-center gap-3">
        <SettingsButton
          variant="primary"
          size="default"
          className="px-5"
          disabled={isSaving}
          onClick={handleSave}
        >
          {isSaving ? t('Menyimpan...') : t('Simpan Perubahan')}
        </SettingsButton>
        {onClose && (
          <SettingsButton
            variant="outline"
            size="default"
            onClick={onClose}
            className="px-4"
          >
            {t('Batal')}
          </SettingsButton>
        )}
      </div>
    </div>
  );
}
