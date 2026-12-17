import { Globe, Tag, BarChart3, Zap, Smile, Sticker, Volume2, Users, KeyRound, UserPlus, Webhook, ScrollText, Ban, ShieldCheck, ShieldAlert, Compass, LineChart, Layers, Sparkles, Building2, Crown } from 'lucide-react';
import type { SettingsNavGroup } from '@/shared/ui/two-pane-settings-dialog';
import { resolveAntAppsDirectoryUrl } from '@/shared/utils/index';

interface BuildColonyNavGroupsOptions {
  activeColonyName?: string;
  isOwnerOrAdmin?: boolean;
  isCommunityEnabled?: boolean;
  t: (key: string, params?: Record<string, any>) => string;
}

export function buildColonyNavGroups({
  activeColonyName,
  isOwnerOrAdmin = true,
  isCommunityEnabled = false,
  t,
}: BuildColonyNavGroupsOptions): SettingsNavGroup[] {
  const groups: SettingsNavGroup[] = [
    {
      key: 'COLONY_SETTINGS',
      title: activeColonyName || t('Colony Settings'),
      items: [
        { id: 'profile', label: t('Colony Profile'), icon: <Globe className="size-4 shrink-0" /> },
        { id: 'colony-tag', label: t('Colony Tag'), icon: <Tag className="size-4 shrink-0" /> },
        { id: 'engagement', label: t('Engagement'), icon: <BarChart3 className="size-4 shrink-0" /> },
        { id: 'boost', label: t('Boost Perks'), icon: <Zap className="size-4 shrink-0" /> },
      ],
    },
  ];

  if (isOwnerOrAdmin) {
    groups.push({
      key: 'ENTERPRISE',
      title: t('Enterprise'),
      items: [
        {
          id: 'enterprise-sso',
          label: t('SSO & Domain Capture'),
          icon: <Building2 className="size-4 shrink-0 text-tier-royal-text" />,
          badge: <Crown className="size-3.5 shrink-0 ml-auto text-tier-royal-text fill-tier-royal/20" />,
        },
      ],
    });
  }

  groups.push({
    key: 'EXPRESSION',
    title: t('Expression'),
    items: [
      { id: 'emoji', label: t('Emoji'), icon: <Smile className="size-4 shrink-0" /> },
      { id: 'stickers', label: t('Stickers'), icon: <Sticker className="size-4 shrink-0" /> },
      { id: 'soundboard', label: t('Soundboard'), icon: <Volume2 className="size-4 shrink-0" /> },
    ],
  });

  const peopleItems = [
    { id: 'members', label: t('Members'), icon: <Users className="size-4 shrink-0" /> },
    ...(isOwnerOrAdmin ? [{ id: 'roles', label: t('Roles'), icon: <KeyRound className="size-4 shrink-0" /> }] : []),
    { id: 'invites', label: t('Invites'), icon: <UserPlus className="size-4 shrink-0" /> },
    ...(isOwnerOrAdmin ? [{ id: 'access', label: t('Access'), icon: <ShieldCheck className="size-4 shrink-0" /> }] : []),
  ];

  groups.push({
    key: 'PEOPLE',
    title: t('People'),
    items: peopleItems,
  });

  const appItems = [
    ...(isOwnerOrAdmin ? [{ id: 'integrations', label: t('Integrations'), icon: <Webhook className="size-4 shrink-0" /> }] : []),
    {
      id: 'antapps-directory',
      label: t('AntApps Directory'),
      icon: <Compass className="size-4 shrink-0" />,
      onClick: () => {
        window.open(resolveAntAppsDirectoryUrl(), '_blank', 'noopener,noreferrer');
      },
    },
  ];

  groups.push({
    key: 'APPS',
    title: t('Apps'),
    items: appItems,
  });

  if (isOwnerOrAdmin) {
    groups.push({
      key: 'MODERATION',
      title: t('Moderation'),
      items: [
        ...(isCommunityEnabled
          ? [{ id: 'safety-setup', label: t('Safety Setup'), icon: <ShieldAlert className="size-4 shrink-0" /> }]
          : []),
        { id: 'audit-log', label: t('Audit Log'), icon: <ScrollText className="size-4 shrink-0" /> },
        { id: 'bans', label: t('Bans'), icon: <Ban className="size-4 shrink-0" /> },
      ],
    });
  }

  const communityItems = [
    {
      id: 'community-overview',
      label: isCommunityEnabled ? t('Community Overview') : t('Enable Community'),
      icon: <Globe className="size-4 shrink-0" />,
    },
    ...(isCommunityEnabled && isOwnerOrAdmin
      ? [{ id: 'onboarding', label: t('Onboarding'), icon: <Sparkles className="size-4 shrink-0" /> }]
      : []),
    ...(isCommunityEnabled
      ? [{ id: 'server-insights', label: t('Colony Insights'), icon: <LineChart className="size-4 shrink-0" /> }]
      : []),
    ...(isOwnerOrAdmin ? [{ id: 'server-template', label: t('Colony Template'), icon: <Layers className="size-4 shrink-0" /> }] : []),
  ];

  groups.push({
    key: 'COMMUNITY',
    title: t('Community Overview'),
    items: communityItems,
  });

  return groups;
}
