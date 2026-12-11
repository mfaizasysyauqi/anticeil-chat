import { useState, useEffect } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { userSettingsApi, NotificationSettings } from '@/features/user-settings/data/datasources/user-settings-api';
import { playPreviewSound as playSharedPreviewSound } from '@/features/user-settings/utils/sound-preview';
import { NotificationsOverviewSection } from '@/features/user-settings/presentation/components/tabs/notifications/notifications-overview-section';
import { NotificationsSoundsSection } from '@/features/user-settings/presentation/components/tabs/notifications/notifications-sounds-section';
import { NotificationsBadgesSection } from '@/features/user-settings/presentation/components/tabs/notifications/notifications-badges-section';
import { NotificationsEmailSection } from '@/features/user-settings/presentation/components/tabs/notifications/notifications-email-section';
import { NotificationsAdvancedSection } from '@/features/user-settings/presentation/components/tabs/notifications/notifications-advanced-section';

export interface NotificationsTabProps {
  onNavigateSection?: (section: string) => void;
}

export function NotificationsTab({ onNavigateSection }: NotificationsTabProps) {
  const { t } = useTranslation();
  const [enableDesktopNotifications, setEnableDesktopNotifications] = useState(true);
  const [enableTaskbarFlashing, setEnableTaskbarFlashing] = useState(true);
  const [notifyStreaming, setNotifyStreaming] = useState(true);
  const [notifyAnniversary, setNotifyAnniversary] = useState(true);
  const [notifyFriendsOnline, setNotifyFriendsOnline] = useState(true);
  const [notifyProfileUpdates, setNotifyProfileUpdates] = useState(true);
  const [notifyReactions, setNotifyReactions] = useState<'all' | 'my-messages' | 'never'>('all');

  const [soundNewMessage, setSoundNewMessage] = useState(true);
  const [soundCurrentChannel, setSoundCurrentChannel] = useState(false);
  const [soundIncomingRing, setSoundIncomingRing] = useState(true);
  const [disableAllSounds, setDisableAllSounds] = useState(false);

  const [enableUnreadBadges, setEnableUnreadBadges] = useState(true);

  const [emailCommunication, setEmailCommunication] = useState(true);
  const [emailSocial, setEmailSocial] = useState(true);
  const [emailAnnouncements, setEmailAnnouncements] = useState(false);
  const [emailTips, setEmailTips] = useState(false);
  const [emailRecommendations, setEmailRecommendations] = useState(false);

  const [mobileTimeout, setMobileTimeout] = useState('10m');
  const [ttsNotifications, setTtsNotifications] = useState<'all-channels' | 'current-channel' | 'never'>('never');
  const [allowTtsCommand, setAllowTtsCommand] = useState(true);

  useEffect(() => {
    userSettingsApi.getSettings().then((s) => {
      const n = s?.notifications;
      if (!n) return;
      if (n.enableDesktopNotifications !== undefined) setEnableDesktopNotifications(n.enableDesktopNotifications);
      if (n.enableTaskbarFlashing !== undefined) setEnableTaskbarFlashing(n.enableTaskbarFlashing);
      if (n.notifyStreaming !== undefined) setNotifyStreaming(n.notifyStreaming);
      if (n.notifyAnniversary !== undefined) setNotifyAnniversary(n.notifyAnniversary);
      if (n.notifyFriendsOnline !== undefined) setNotifyFriendsOnline(n.notifyFriendsOnline);
      if (n.notifyProfileUpdates !== undefined) setNotifyProfileUpdates(n.notifyProfileUpdates);
      if (n.notifyReactions !== undefined) setNotifyReactions(n.notifyReactions);
      if (n.soundNewMessage !== undefined) setSoundNewMessage(n.soundNewMessage);
      if (n.soundCurrentChannel !== undefined) setSoundCurrentChannel(n.soundCurrentChannel);
      if (n.soundIncomingRing !== undefined) setSoundIncomingRing(n.soundIncomingRing);
      if (n.disableAllSounds !== undefined) setDisableAllSounds(n.disableAllSounds);
      if (n.enableUnreadBadges !== undefined) setEnableUnreadBadges(n.enableUnreadBadges);
      if (n.emailCommunication !== undefined) setEmailCommunication(n.emailCommunication);
      if (n.emailSocial !== undefined) setEmailSocial(n.emailSocial);
      if (n.emailAnnouncements !== undefined) setEmailAnnouncements(n.emailAnnouncements);
      if (n.emailTips !== undefined) setEmailTips(n.emailTips);
      if (n.emailRecommendations !== undefined) setEmailRecommendations(n.emailRecommendations);
      if (n.mobileTimeout !== undefined) setMobileTimeout(n.mobileTimeout);
      if (n.ttsNotifications !== undefined) {
        const mapped =
          n.ttsNotifications === 'all'
            ? 'all-channels'
            : n.ttsNotifications === 'current'
            ? 'current-channel'
            : n.ttsNotifications;
        setTtsNotifications(mapped as any);
      }
      if (n.allowTtsCommand !== undefined) setAllowTtsCommand(n.allowTtsCommand);
    });
  }, []);

  const updateNotify = (partial: Partial<NotificationSettings>) => {
    userSettingsApi.updateSettings({
      notifications: partial as any,
    });
    toast.success(t('Pengaturan notifikasi disimpan!'));
  };

  const playPreviewSound = (type: string) => {
    playSharedPreviewSound(type);
    toast.success(t('Efek suara diputar'));
  };

  return (
    <div className="space-y-8">
      <NotificationsOverviewSection
        enableDesktopNotifications={enableDesktopNotifications}
        setEnableDesktopNotifications={setEnableDesktopNotifications}
        enableTaskbarFlashing={enableTaskbarFlashing}
        setEnableTaskbarFlashing={setEnableTaskbarFlashing}
        notifyStreaming={notifyStreaming}
        setNotifyStreaming={setNotifyStreaming}
        notifyAnniversary={notifyAnniversary}
        setNotifyAnniversary={setNotifyAnniversary}
        notifyFriendsOnline={notifyFriendsOnline}
        setNotifyFriendsOnline={setNotifyFriendsOnline}
        notifyProfileUpdates={notifyProfileUpdates}
        setNotifyProfileUpdates={setNotifyProfileUpdates}
        notifyReactions={notifyReactions}
        setNotifyReactions={setNotifyReactions}
        updateNotify={updateNotify}
      />

      <div className="border-t border-border/50" />

      <NotificationsSoundsSection
        soundNewMessage={soundNewMessage}
        setSoundNewMessage={setSoundNewMessage}
        soundCurrentChannel={soundCurrentChannel}
        setSoundCurrentChannel={setSoundCurrentChannel}
        soundIncomingRing={soundIncomingRing}
        setSoundIncomingRing={setSoundIncomingRing}
        disableAllSounds={disableAllSounds}
        setDisableAllSounds={setDisableAllSounds}
        updateNotify={updateNotify}
        playPreviewSound={playPreviewSound}
        onNavigateSection={onNavigateSection}
      />

      <div className="border-t border-border/50" />

      <NotificationsBadgesSection
        enableUnreadBadges={enableUnreadBadges}
        setEnableUnreadBadges={setEnableUnreadBadges}
        updateNotify={updateNotify}
      />

      <div className="border-t border-border/50" />

      <NotificationsEmailSection
        emailCommunication={emailCommunication}
        setEmailCommunication={setEmailCommunication}
        emailSocial={emailSocial}
        setEmailSocial={setEmailSocial}
        emailAnnouncements={emailAnnouncements}
        setEmailAnnouncements={setEmailAnnouncements}
        emailTips={emailTips}
        setEmailTips={setEmailTips}
        emailRecommendations={emailRecommendations}
        setEmailRecommendations={setEmailRecommendations}
        updateNotify={updateNotify}
      />

      <div className="border-t border-border/50" />

      <NotificationsAdvancedSection
        mobileTimeout={mobileTimeout}
        setMobileTimeout={setMobileTimeout}
        ttsNotifications={ttsNotifications}
        setTtsNotifications={setTtsNotifications}
        allowTtsCommand={allowTtsCommand}
        setAllowTtsCommand={setAllowTtsCommand}
        updateNotify={updateNotify}
      />
    </div>
  );
}
