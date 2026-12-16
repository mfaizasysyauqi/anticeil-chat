import { getAuthToken } from '@/core/network/auth-token';
import { useState, useEffect, useMemo } from 'react';
import { useCalendarEvents } from '@/shared/hooks/calendar/use-calendar-events';
import { useAssignments } from '@/shared/hooks/assignments/use-assignments';;
import { useCallLogs } from '@/shared/hooks/calls/use-call-logs';;
import { useMessageRequests } from '@/shared/hooks/message-requests/use-message-requests';;
import { useNotifications } from '@/shared/hooks/notifications/use-notifications';;
import { useFriendsManager } from '@/shared/hooks/friends/use-friends-manager';

export interface UseChatSubsystemsOptions {
  currentUser: any;
  members: any[];
  dmChannels: any[];
  t: (key: string, params?: Record<string, any>) => string;
}

export function useChatSubsystems({
  currentUser,
  members,
  dmChannels,
  t,
}: UseChatSubsystemsOptions) {
  // 1. Calendar Events
  const {
    events: calendarEvents,
    handleCreateEvent: createCalendarEvent,
    handleUpdateEvent: updateCalendarEvent,
    handleDeleteEvent: deleteCalendarEvent,
  } = useCalendarEvents();
  const [isColonyEventsModalOpen, setIsColonyEventsModalOpen] = useState(false);

  // 2. Assignments
  const { assignments, setAssignments, handleToggleComplete, handleUpdateAssignment, handleDeleteAssignment } = useAssignments();

  // 3. Call Logs
  const { calls: callLogs, handleCreateCallLog, handleDeleteCallLog } = useCallLogs();

  // 4. Message Requests
  const {
    requests: messageRequests,
    handleAccept: handleAcceptMessageRequestRaw,
    handleIgnore: handleIgnoreMessageRequest,
    handleSpam: handleReportSpamMessageRequest,
  } = useMessageRequests();

  // 5. Notifications
  const {
    notifications,
    loadError: notificationsLoadError,
    refetch: refetchNotifications,
    handleMarkAsRead: handleMarkNotificationRead,
    handleMarkAllAsRead: handleMarkAllNotificationsRead,
  } = useNotifications([], currentUser?.id);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  // 6. Friends Manager
  const friends = useFriendsManager({
    displayMembers: members,
    currentUser,
    members,
    dmChannels,
    t,
  });

  // 7. Modals / Search state
  const [isUserSettingsOpen, setIsUserSettingsOpen] = useState(
    () => readSettingsSectionFromUrl() !== null,
  );
  const [userSettingsInitialSection, setUserSettingsInitialSection] = useState<string>(
    () => readSettingsSectionFromUrl() || 'account',
  );
  const handleOpenUserSettings = (section: string = 'account') => {
    setUserSettingsInitialSection(section);
    setIsUserSettingsOpen(true);
  };

  useEffect(() => {
    const handlePopState = () => {
      const section = readSettingsSectionFromUrl();

      if (section) {
        setUserSettingsInitialSection(section);
        setIsUserSettingsOpen(true);
      } else {
        setIsUserSettingsOpen(false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const handleOpenSettingsEvent = (e: any) => {
      const token =
        typeof window !== 'undefined'
          ? getAuthToken()
          : null;
      if (!token) {
        window.dispatchEvent(new CustomEvent('anticeil_open_auth_dialog'));
        return;
      }
      const section = e?.detail?.section || 'nitro';
      handleOpenUserSettings(section);
    };
    const handleCloseSettingsEvent = () => {
      setIsUserSettingsOpen(false);
    };
    const handleOpenVoiceSettingsEvent = () => {
      handleOpenSettingsEvent({ detail: { section: 'voice' } });
    };
    window.addEventListener('anticeil_open_user_settings', handleOpenSettingsEvent);
    window.addEventListener('anticeil_open_voice_settings', handleOpenVoiceSettingsEvent);
    window.addEventListener('anticeil_close_user_settings', handleCloseSettingsEvent);
    return () => {
      window.removeEventListener('anticeil_open_user_settings', handleOpenSettingsEvent);
      window.removeEventListener('anticeil_open_voice_settings', handleOpenVoiceSettingsEvent);
      window.removeEventListener('anticeil_close_user_settings', handleCloseSettingsEvent);
    };
  }, []);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const handleOpenEditProfile = () => {
    setIsEditProfileOpen(true);
  };

  const [isDmSearchOpen, setIsDmSearchOpen] = useState(false);
  const [dmSearchQuery, setDmSearchQuery] = useState('');
  const [isCreateGroupDmOpen, setIsCreateGroupDmOpen] = useState(false);

  return {
    calendarEvents,
    createCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    isColonyEventsModalOpen,
    setIsColonyEventsModalOpen,
    assignments,
    setAssignments,
    handleToggleComplete,
    handleUpdateAssignment,
    handleDeleteAssignment,
    callLogs,
    handleCreateCallLog,
    handleDeleteCallLog,
    messageRequests,
    handleAcceptMessageRequestRaw,
    handleIgnoreMessageRequest,
    handleReportSpamMessageRequest,
    notifications,
    notificationsLoadError,
    refetchNotifications,
    handleMarkNotificationRead,
    handleMarkAllNotificationsRead,
    unreadNotifCount,
    friends,
    isUserSettingsOpen,
    setIsUserSettingsOpen,
    userSettingsInitialSection,
    handleOpenUserSettings,
    isEditProfileOpen,
    setIsEditProfileOpen,
    handleOpenEditProfile,
    isDmSearchOpen,
    setIsDmSearchOpen,
    dmSearchQuery,
    setDmSearchQuery,
    isCreateGroupDmOpen,
    setIsCreateGroupDmOpen,
  };
}

function readSettingsSectionFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('settings');
}
