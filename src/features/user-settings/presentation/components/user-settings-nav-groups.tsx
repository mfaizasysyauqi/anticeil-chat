import { User, Mic, Palette, Shield, ShieldAlert, Bell, Zap, Gem, CreditCard, Gift, Receipt, Laptop, Users, Gamepad2, Link2, SlidersHorizontal, Languages, Layers, Code2 } from 'lucide-react';
import type { SettingsNavGroup } from '@/shared/ui/two-pane-settings-dialog';
import type { SettingsSection } from '@/features/user-settings/domain/entities/index';

interface BuildUserSettingsNavGroupsParams {
  t: (text: string, params?: Record<string, any>) => string;
  familyTabEnabled: boolean;
  activeSection: SettingsSection;
  pendingFamilyCount: number;
}

export function buildUserSettingsNavGroups({
  t,
  familyTabEnabled,
  activeSection,
  pendingFamilyCount,
}: BuildUserSettingsNavGroupsParams): SettingsNavGroup[] {
  return [
      {
        key: 'USER_SETTINGS',
        title: t('User Settings'),
        items: [
          {
            id: 'account',
            label: t('Account'),
            icon: <User className="w-4 h-4" />,
            badge:
              pendingFamilyCount > 0 ? (
                <span className="px-1.5 py-0.5 text-xss font-bold rounded-full bg-destructive-solid text-destructive-foreground">
                  {pendingFamilyCount}
                </span>
              ) : undefined,
            subItems: [
              { id: 'account-info', label: t('Account Info') },
              { id: 'account-security', label: t('Password & Security') },
              { id: 'account-status', label: t('Account Status') },
              ...(familyTabEnabled || activeSection === 'account-family' || pendingFamilyCount > 0
                ? [{ id: 'account-family', label: t('Family Center') }]
                : []),
            ],
          },
          {
            id: 'privacy',
            label: t('Data & Privacy'),
            icon: <Shield className="w-4 h-4" />,
            subItems: [
              { id: 'privacy-how-we-use', label: t('How Anticeil Uses My Data') },
              { id: 'privacy-profile', label: t('Profile Privacy') },
              { id: 'privacy-e2e', label: t('Voice End-to-end Encryption') },
            ],
          },
          {
            id: 'permissions',
            label: t('Messaging Permissions'),
            icon: <ShieldAlert className="w-4 h-4" />,
            subItems: [
              { id: 'permissions-content-filters', label: t('Content Filters') },
              { id: 'permissions-spam-filters', label: t('Spam Filters') },
              { id: 'permissions-direct-messages', label: t('Direct Messages') },
              { id: 'permissions-friend-requests', label: t('Friend Requests') },
              { id: 'permissions-connected-games', label: t('Connected Apps') },
            ],
          },
          {
            id: 'notifications',
            label: t('Notifications'),
            icon: <Bell className="w-4 h-4" />,
            subItems: [
              { id: 'notifications-overview', label: t('Overview') },
              { id: 'notifications-sounds', label: t('Sounds') },
              { id: 'notifications-badges', label: t('Badges') },
              { id: 'notifications-email', label: t('Email') },
              { id: 'notifications-advanced', label: t('Advanced') },
            ],
          },
        ],
      },
      {
        key: 'BILLING_SETTINGS',
        title: t('Billing Settings'),
        items: [
          {
            id: 'nitro',
            label: 'Nectar',
            icon: <Zap className="w-4 h-4 text-warning-text" />,
            badge: (
              <span className="text-[9px] font-black uppercase tracking-wider bg-linear-to-r from-tier-nectar to-tier-nectar-accent text-tier-nectar-foreground px-1.5 py-0.5 rounded-full shadow-xs">
                {t('DISCOUNT')}
              </span>
            ),
          },
          { id: 'boost', label: t('Colony Boost'), icon: <Gem className="w-4 h-4 text-info-text" /> },
          { id: 'subscriptions', label: t('Subscriptions'), icon: <CreditCard className="w-4 h-4" /> },
          {
            id: 'gifts',
            label: t('Gift Inventory'),
            icon: <Gift className="w-4 h-4" />,
            subItems: [
              { id: 'gift-redeem-codes', label: t('Redeem Codes') },
              { id: 'gift-gifting-badge', label: t('The Gifting Badge') },
              { id: 'gift-purchased', label: t('Gifts I Purchased') },
            ],
          },
          {
            id: 'billing',
            label: t('Billing'),
            icon: <Receipt className="w-4 h-4" />,
            subItems: [
              { id: 'billing-payment-methods', label: t('Payment Methods') },
              { id: 'billing-transaction-history', label: t('Transaction History') },
            ],
          },
        ],
      },
      {
        key: 'APP_SETTINGS',
        title: t('App Settings'),
        items: [
          {
            id: 'voice',
            label: t('Voice & Video'),
            icon: <Mic className="w-4 h-4" />,
            subItems: [
              { id: 'voice-voice', label: t('Voice') },
              { id: 'voice-camera', label: t('Camera') },
              { id: 'voice-streaming', label: t('Streaming') },
              { id: 'voice-sounds', label: t('Sounds') },
              { id: 'voice-soundboard', label: t('Soundboard') },
              { id: 'voice-advanced', label: t('Advanced') },
            ],
          },
          {
            id: 'appearance',
            label: t('Appearance'),
            icon: <Palette className="w-4 h-4" />,
            subItems: [
              { id: 'appearance-theme', label: t('Theme') },
              { id: 'appearance-app-icon', label: t('App Icon') },
              { id: 'appearance-messages', label: t('Messages') },
              { id: 'appearance-chat-box', label: t('Chat Box') },
              { id: 'appearance-search', label: t('Search') },
              { id: 'appearance-streamer-mode', label: t('Streamer Mode') },
            ],
          },
          {
            id: 'accessibility',
            label: t('Accessibility'),
            icon: <SlidersHorizontal className="w-4 h-4" />,
            subItems: [
              { id: 'accessibility-text-readability', label: t('Text Readability') },
              { id: 'accessibility-visual-density', label: t('Visual Density') },
              { id: 'accessibility-color-contrast', label: t('Color & Contrast') },
              { id: 'accessibility-reduced-motion', label: t('Reduced Motion') },
              { id: 'accessibility-audio-screen-reader', label: t('Audio & Screen Reader') },
            ],
          },
          {
            id: 'system',
            label: t('System'),
            icon: <Laptop className="w-4 h-4" />,
            subItems: [
              { id: 'system-general', label: t('General') },
              { id: 'system-custom-keybinds', label: t('Custom Keybinds') },
              { id: 'system-default-keybinds', label: t('Default Keybinds') },
              { id: 'system-helper', label: t('System Helper') },
              { id: 'system-advanced', label: t('Advanced') },
            ],
          },
          {
            id: 'language',
            label: t('Language & Time'),
            icon: <Languages className="w-4 h-4" />,
          },
        ],
      },
      {
        key: 'GAMES_APPS',
        title: t('Games & Apps'),
        items: [
          {
            id: 'registered_games',
            label: t('Registered App'),
            icon: <Gamepad2 className="w-4 h-4" />,
            subItems: [
              { id: 'registered-current-game', label: t('Current App') },
              { id: 'registered-added-games', label: t('Added Apps') },
            ],
          },
          {
            id: 'activity_privacy',
            label: t('Activity Privacy'),
            icon: <Users className="w-4 h-4" />,
            subItems: [
              { id: 'activity-what-i-share', label: t('What Activity I Share') },
              { id: 'activity-where-i-share', label: t('Where I Share Activity') },
              { id: 'activity-joining', label: t('Activity Joining') },
            ],
          },
          {
            id: 'overlay',
            label: t('App Overlay'),
            icon: <Layers className="w-4 h-4" />,
            subItems: [
              { id: 'overlay-overview', label: t('Overview') },
              { id: 'overlay-widgets', label: t('Widgets') },
              { id: 'overlay-voice-widget', label: t('Voice Widget') },
              { id: 'overlay-notifications', label: t('Notifications') },
            ],
          },
          {
            id: 'connected_apps',
            label: t('Connected Apps'),
            icon: <Link2 className="w-4 h-4" />,
            subItems: [
              { id: 'connected-connections', label: t('Konektor') },
              { id: 'connected-authorized-apps', label: t('Authorized Apps') },
            ],
          },
        ],
      },
      {
        key: 'DEVELOPER_SETTINGS',
        items: [
          {
            id: 'developer',
            label: t('Developer'),
            icon: <Code2 className="w-4 h-4" />,
          },
        ],
      },
  ];
}
