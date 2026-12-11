import React from 'react';
import { Hash, Users, Store, Compass, Calendar, Backpack, PhoneCall, Bell, Mail, Rocket, Volume2, Columns3 } from 'lucide-react';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';

export function resolveTopBarTitle({
  activeColony,
  activeChannel,
  homeView,
  isHome,
  isFriendsView,
  isAiCommandCenterView,
  t,
}: {
  activeColony?: Colony | null;
  activeChannel?: ColonyChannel | null;
  homeView?: string;
  isHome?: boolean;
  isFriendsView?: boolean;
  isAiCommandCenterView?: boolean;
  t: (key: string, params?: Record<string, any>) => string;
}): { title: string; IconNode: React.ReactNode } {
  // Determine current context title and icon (100% synchronized with sidebar navigation)
  let title = 'Anticeil';
  let IconNode: React.ReactNode = null;

  if (activeColony && !isHome) {
    if (activeChannel) {
      title = activeChannel.name;
      if (activeChannel.type === 'voice') {
        IconNode = <Volume2 className="size-3.5 text-muted-foreground shrink-0" />;
      } else if (activeChannel.type === 'kanban') {
        IconNode = <Columns3 className="size-3.5 text-muted-foreground shrink-0" />;
      } else {
        IconNode = <Hash className="size-3.5 text-muted-foreground shrink-0" />;
      }
    } else {
      title = activeColony.name || t('Colony');
      IconNode = (
        <span className="size-3.5 rounded bg-primary/20 text-primary font-bold text-[9px] flex items-center justify-center shrink-0">
          {title.charAt(0).toUpperCase()}
        </span>
      );
    }
  } else if (isAiCommandCenterView || homeView === 'ai') {
    title = t('Atlas Agent');
    IconNode = (
      <img src="/atlas-head.png" alt="Atlas" className="size-3.5 object-contain shrink-0" />
    );
  } else if (isFriendsView || homeView === 'friends') {
    title = t('Teman');
    IconNode = <Users className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (homeView === 'apps' || (!homeView && !activeChannel)) {
    title = t('Aplikasi');
    IconNode = <Rocket className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (homeView === 'colonies' || homeView === 'servers') {
    title = t('Colony');
    IconNode = <Compass className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (homeView === 'shop') {
    title = t('Shop');
    IconNode = <Store className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (homeView === 'quests') {
    title = t('Quests');
    IconNode = <Compass className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (homeView === 'calendar') {
    title = t('Kalender');
    IconNode = <Calendar className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (homeView === 'assignments') {
    title = t('Tugas Saya');
    IconNode = <Backpack className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (homeView === 'calls') {
    title = t('Panggilan');
    IconNode = <PhoneCall className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (homeView === 'message-requests') {
    title = t('Permintaan Pesan');
    IconNode = <Mail className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (homeView === 'notifications') {
    title = t('Notifikasi');
    IconNode = <Bell className="size-3.5 text-muted-foreground shrink-0" />;
  } else if (activeChannel) {
    title = activeChannel.name;
    if (activeChannel.isGroupDm || activeChannel.id?.startsWith('gdm-')) {
      IconNode = <Users className="size-3.5 text-muted-foreground shrink-0" />;
    } else if (
      activeChannel.isDirectMessage ||
      activeChannel.id?.startsWith('dm-') ||
      activeChannel.category === 'DIRECT MESSAGES'
    ) {
      IconNode = <span className="text-muted-foreground font-bold text-xs shrink-0 select-none">@</span>;
    } else if (activeChannel.type === 'voice') {
      IconNode = <Volume2 className="size-3.5 text-muted-foreground shrink-0" />;
    } else if (activeChannel.type === 'kanban') {
      IconNode = <Columns3 className="size-3.5 text-muted-foreground shrink-0" />;
    } else {
      IconNode = <Hash className="size-3.5 text-muted-foreground shrink-0" />;
    }
  }

  return { title, IconNode };
}
