import { useState, useEffect, useMemo } from 'react';
import { friendsApi } from '@/features/friends/data/datasources/friends-api';
import type { ColonyMember } from '@/features/chat/domain/entities/chat-types';
import type { FriendMember } from '@/features/friends/domain/entities/index';
import { toast } from 'sonner';

interface UseColonyInviteDialogOptions {
  open: boolean;
  members?: ColonyMember[];
  onInviteUsername: (username: string, userId?: string) => Promise<boolean | void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useColonyInviteDialog({
  open,
  members = [],
  onInviteUsername,
  t,
}: UseColonyInviteDialogOptions) {
  const [searchQuery, setSearchQuery] = useState('');
  const [candidateUsers, setCandidateUsers] = useState<FriendMember[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [userNotFound, setUserNotFound] = useState<string | null>(null);

  // Load available users when dialog opens
  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      setUserNotFound(null);
      return;
    }

    let isMounted = true;
    const loadUsers = async () => {
      setIsLoadingUsers(true);
      try {
        // Fetch candidates from friends / users API
        const [friends, searched] = await Promise.all([
          friendsApi.getFriends().catch(() => []),
          friendsApi.searchUsers('a').catch(() => []),
        ]);

        if (isMounted) {
          const map = new Map<string, FriendMember>();
          // Include workspace members if passed
          members.forEach((m) => {
            if (m && m.id) {
              map.set(m.id, {
                id: m.id,
                name: m.name,
                username: m.username || null,
                avatar: m.avatar || null,
                email: m.email || '',
                status: m.status || 'online',
              });
            }
          });
          friends.forEach((f) => {
            if (f && f.id) map.set(f.id, f);
          });
          searched.forEach((s) => {
            if (s && s.id) map.set(s.id, s);
          });

          setCandidateUsers(Array.from(map.values()));
        }
      } catch (err) {
        console.warn('Failed to load candidate users for invite dialog', err);
      } finally {
        if (isMounted) setIsLoadingUsers(false);
      }
    };

    loadUsers();
    return () => {
      isMounted = false;
    };
  }, [open, members]);

  // Dynamically filter users based on search query
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().replace(/^@/, '').toLowerCase();
    if (!q) return candidateUsers;
    return candidateUsers.filter((u) => {
      const matchName = u.name.toLowerCase().includes(q);
      const matchUser = u.username && u.username.toLowerCase().includes(q);
      const matchEmail = u.email && u.email.toLowerCase().includes(q);
      return matchName || matchUser || matchEmail;
    });
  }, [candidateUsers, searchQuery]);

  // Search more from DB if query produces no candidates
  const handleSearchSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = searchQuery.trim().replace(/^@/, '');
    if (!clean) return;

    setIsLoadingUsers(true);
    setUserNotFound(null);
    try {
      const results = await friendsApi.searchUsers(clean);
      if (results.length > 0) {
        setCandidateUsers((prev) => {
          const map = new Map<string, FriendMember>();
          prev.forEach((u) => map.set(u.id, u));
          results.forEach((r) => map.set(r.id, r));
          return Array.from(map.values());
        });
      } else if (filteredUsers.length === 0) {
        setUserNotFound(clean);
      }
    } catch {
      setUserNotFound(clean);
    } finally {
      setIsLoadingUsers(false);
    }
  };

  const handleInviteUser = async (user: FriendMember) => {
    setInvitingId(user.id);
    setUserNotFound(null);
    try {
      const usernameOrName = user.username || user.name;
      const success = await onInviteUsername(usernameOrName, user.id);
      if (success !== false) {
        setSentMap((prev) => ({ ...prev, [user.id]: true }));
      }
    } finally {
      setInvitingId(null);
    }
  };

  const handleDirectInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawUser = searchQuery.trim().replace(/^@/, '');
    if (!rawUser) {
      toast.error(t('Masukkan username yang ingin diundang'));
      return;
    }

    // If top match exists in filtered users, invite that user directly
    const topMatch = filteredUsers[0];
    if (topMatch && (topMatch.username?.toLowerCase() === rawUser.toLowerCase() || topMatch.name.toLowerCase() === rawUser.toLowerCase())) {
      await handleInviteUser(topMatch);
      return;
    }

    setInvitingId('manual');
    setUserNotFound(null);
    try {
      const success = await onInviteUsername(rawUser);
      if (success === false) {
        setUserNotFound(rawUser);
      } else {
        setSearchQuery('');
      }
    } catch {
      setUserNotFound(rawUser);
    } finally {
      setInvitingId(null);
    }
  };

  return {
    searchQuery,
    setSearchQuery,
    isLoadingUsers,
    sentMap,
    invitingId,
    userNotFound,
    setUserNotFound,
    filteredUsers,
    handleSearchSubmit,
    handleInviteUser,
    handleDirectInviteSubmit,
  };
}
