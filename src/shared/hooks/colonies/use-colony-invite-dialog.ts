import { useState, useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { friendsApi } from '@/shared/api/friends/friends-api';
import type { ColonyMember } from '@/core/types';
import type { FriendMember } from '@/shared/contracts/friends/index';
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
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [userNotFound, setUserNotFound] = useState<string | null>(null);

  const membersKey = useMemo(
    () =>
      members
        .map((m) => m.id)
        .sort()
        .join(','),
    [members],
  );

  const candidatesKey = ['invite-candidates', membersKey] as const;

  const usersQuery = useQuery({
    queryKey: candidatesKey,
    queryFn: async () => {
      const [friends, searched] = await Promise.all([
        friendsApi.getFriends().catch(() => []),
        friendsApi.searchUsers('a').catch(() => []),
      ]);

      const map = new Map<string, FriendMember>();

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

      return Array.from(map.values());
    },
    enabled: open,
  });

  const candidateUsers = usersQuery.data ?? [];

  const searchMutation = useMutation({
    mutationFn: (term: string) => friendsApi.searchUsers(term),
  });

  const inviteMutation = useMutation({
    mutationFn: (user: FriendMember) => onInviteUsername(user.username || user.name, user.id),
  });

  const directInviteMutation = useMutation({
    mutationFn: (rawUser: string) => onInviteUsername(rawUser),
  });

  // Reset transient state when dialog closes
  useEffect(() => {
    if (!open) {
      setSearchQuery('');
      setUserNotFound(null);
    }
  }, [open]);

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

    setUserNotFound(null);
    try {
      const results = await searchMutation.mutateAsync(clean);
      if (results.length > 0) {
        queryClient.setQueryData<FriendMember[]>(candidatesKey, (prev) => {
          const map = new Map<string, FriendMember>();
          (prev ?? []).forEach((u) => map.set(u.id, u));
          results.forEach((r) => map.set(r.id, r));
          return Array.from(map.values());
        });
      } else if (filteredUsers.length === 0) {
        setUserNotFound(clean);
      }
    } catch {
      setUserNotFound(clean);
    }
  };

  const handleInviteUser = async (user: FriendMember) => {
    setInvitingId(user.id);
    setUserNotFound(null);
    try {
      const success = await inviteMutation.mutateAsync(user);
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
    if (
      topMatch &&
      (topMatch.username?.toLowerCase() === rawUser.toLowerCase() ||
        topMatch.name.toLowerCase() === rawUser.toLowerCase())
    ) {
      await handleInviteUser(topMatch);
      return;
    }

    setInvitingId('manual');
    setUserNotFound(null);
    try {
      const success = await directInviteMutation.mutateAsync(rawUser);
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
    isLoadingUsers: usersQuery.isFetching || searchMutation.isPending,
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
