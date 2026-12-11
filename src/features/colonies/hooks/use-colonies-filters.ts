import { useState, useMemo } from 'react';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { ColonyInvitation } from '@/features/colonies/domain/entities/colony';
import { useChatPrefs } from '@/features/chat/data/datasources/chat-prefs-api';
import type { ChatListFilter } from '@/shared/ui/chat-list-filter-bar';

interface UseColoniesFiltersParams {
  colonyList: Colony[];
  colonyInvitations: ColonyInvitation[];
  publicColonies: Colony[];
  searchQuery: string;
  currentUser?: any;
}

export function useColoniesFilters({
  colonyList,
  colonyInvitations,
  publicColonies,
  searchQuery,
  currentUser,
}: UseColoniesFiltersParams) {
  const myColonies = colonyList.filter((s) => s.id !== 'anticeil');
  const { prefs, performAction, createList, toggleListItem, deleteList } = useChatPrefs(currentUser?.id);
  const [activeListFilter, setActiveListFilter] = useState<ChatListFilter>('all');
  const [isNewListOpen, setIsNewListOpen] = useState(false);
  const [newListInitialIds, setNewListInitialIds] = useState<string[]>([]);

  const baseFilteredMyColonies = myColonies.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredMyColonies = useMemo(() => {
    if (activeListFilter === 'unread') {
      return baseFilteredMyColonies.filter((c) => prefs.unreadIds.includes(c.id));
    }
    if (activeListFilter === 'favourites') {
      return baseFilteredMyColonies.filter((c) => prefs.favouriteIds.includes(c.id));
    }
    if (activeListFilter === 'archived') {
      return baseFilteredMyColonies.filter((c) => prefs.archivedIds.includes(c.id));
    }
    if (activeListFilter !== 'all') {
      const targetList = prefs.lists.find((l) => l.id === activeListFilter);
      if (targetList) {
        return baseFilteredMyColonies.filter((c) => targetList.itemIds.includes(c.id));
      }
    }
    return baseFilteredMyColonies.filter((c) => !prefs.archivedIds.includes(c.id));
  }, [baseFilteredMyColonies, activeListFilter, prefs]);

  const isColonyUnread = (c: Colony) =>
    prefs.unreadIds.includes(c.id) || Boolean((c as any).unreadCount > 0);

  const colonyCountsByList = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of prefs.lists) {
      map[l.id] = myColonies.filter(
        (c) => l.itemIds.includes(c.id) && isColonyUnread(c),
      ).length;
    }
    return map;
  }, [prefs.lists, prefs.unreadIds, myColonies]);

  const filteredPendingInvites = colonyInvitations.filter(
    (inv) =>
      ((inv.colonyName || inv.serverName || "Colony") || inv.serverName || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inv.inviterName || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inv.colonyDescription && inv.colonyDescription.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredExplore = publicColonies.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return {
    myColonies,
    prefs,
    performAction,
    createList,
    toggleListItem,
    deleteList,
    activeListFilter,
    setActiveListFilter,
    isNewListOpen,
    setIsNewListOpen,
    newListInitialIds,
    setNewListInitialIds,
    filteredMyColonies,
    colonyCountsByList,
    filteredPendingInvites,
    filteredExplore,
  };
}
