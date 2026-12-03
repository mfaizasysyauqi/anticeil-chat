export type SettingsSection =
  | 'account'
  | 'account-family'
  | 'family'
  | 'profiles'
  | 'privacy'
  | 'privacy-how-we-use'
  | 'privacy-profile'
  | 'privacy-e2e'
  | 'permissions'
  | 'notifications'
  | 'nitro'
  | 'boost'
  | 'subscriptions'
  | 'gifts'
  | 'billing'
  | 'voice'
  | 'camera'
  | 'appearance'
  | 'accessibility'
  | 'system'
  | 'language'
  | 'keybinds'
  | 'registered_games'
  | 'registered-current-game'
  | 'registered-added-games'
  | 'activity_privacy'
  | 'activity-what-i-share'
  | 'activity-where-i-share'
  | 'activity-joining'
  | 'overlay'
  | 'overlay-overview'
  | 'overlay-widgets'
  | 'overlay-voice-widget'
  | 'overlay-notifications'
  | 'connected_apps'
  | 'connected-connections'
  | 'connected-authorized-apps'
  | 'developer';

export interface UserSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUser: any;
  currentUserName: string;
  onSaveDisplayName: (name: string) => Promise<void> | void;
  isSavingDisplayName?: boolean;
  onSaveUsername: (username: string) => Promise<void> | void;
  isSavingUsername?: boolean;
  theme: any;
  setTheme: (theme: any) => void;
  onGoogleSignIn: () => void;
  onLogout: () => void;
  initialSection?: string;
  onOpenEditProfile?: () => void;
  colonies?: any[];
}
