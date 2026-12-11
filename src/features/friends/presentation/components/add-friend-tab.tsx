import React, { useState } from 'react';
import { Sparkles, Search, Loader2, Check, UserCheck, AlertCircle, UserPlus } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { Separator } from '@/shared/ui/separator';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import { useTranslation } from '@/core/i18n/index';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { formatUsername } from '@/shared/utils/index';
import { friendsApi, deduplicateUsers } from '@/features/friends/data/datasources/friends-api';
import type { FriendMember, FriendRequest } from '@/features/friends/domain/entities/index';
import type { ColonyMember } from '@/features/chat/domain/entities/chat-types';

export interface AddFriendTabProps {
  onAddFriend: (username: string, userId?: string, note?: string) => Promise<void> | void;
  isAddingFriend?: boolean;
  currentUser?: any;
  allFriends?: FriendMember[];
  friendRequests?: FriendRequest[];
  members?: ColonyMember[];
}

export function AddFriendTab({
  onAddFriend,
  isAddingFriend = false,
  currentUser,
  allFriends = [],
  friendRequests = [],
  members = [],
}: AddFriendTabProps) {
  const { t } = useTranslation();
  const [inputVal, setInputVal] = useState('');
  const [introNote, setIntroNote] = useState('');
  const [searchedQuery, setSearchedQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchResults, setSearchResults] = useState<FriendMember[]>([]);
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = inputVal.trim().replace(/^@/, '');
    if (!clean) return;

    setSearchedQuery(clean);
    setIsSearching(true);
    setHasSearched(true);

    try {
      const apiResults = await friendsApi.searchUsers(clean);
      const qLower = clean.toLowerCase();
      const friendMatches: FriendMember[] = allFriends.filter(
        (f) =>
          (f.username && f.username.toLowerCase().includes(qLower)) ||
          f.name.toLowerCase().includes(qLower) ||
          (f.email && f.email.toLowerCase().includes(qLower)),
      );
      const localMatches: FriendMember[] = members
        .filter(
          (m) =>
            (m.username && m.username.toLowerCase().includes(qLower)) ||
            m.name.toLowerCase().includes(qLower) ||
            (m.email && m.email.toLowerCase().includes(qLower)),
        )
        .map((m) => ({
          id: m.id,
          name: m.name,
          username: m.username || null,
          avatar: m.avatar || null,
          status: m.status || 'online',
        }));

      setSearchResults(deduplicateUsers([...apiResults, ...friendMatches, ...localMatches]));
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendRequest = async (user: FriendMember) => {
    setSendingId(user.id);
    try {
      await onAddFriend(user.username || user.name, user.id, introNote.trim() || undefined);
      setSentMap((prev) => ({ ...prev, [user.id]: true }));
    } finally {
      setSendingId(null);
    }
  };

  const isUserFriend = (u: FriendMember) => {
    return allFriends.some(
      (f) => f.id === u.id || (u.username && f.username?.toLowerCase() === u.username.toLowerCase()),
    );
  };

  const isUserPending = (u: FriendMember) => {
    return (
      sentMap[u.id] ||
      friendRequests.some(
        (r) =>
          r.direction === 'outgoing' &&
          (r.id === u.id || (u.username && r.username?.toLowerCase() === u.username.toLowerCase())),
      )
    );
  };

  return (
    <div className="w-full max-w-2xl">
      <h2 className="text-sm font-bold text-foreground uppercase tracking-wider mb-1">
        {t('Tambah Teman')}
      </h2>
      <p className="text-xs text-muted-foreground mb-4">
        {t('Cari nama pengguna atau nama lengkap teman untuk mengirim permintaan pertemanan.')}
      </p>

      <form onSubmit={handleSearch}>
        <div className="relative flex items-center rounded-lg bg-card border border-border focus-within:border-primary/80 transition-colors p-2 shadow-2xs">
          <Search className="w-4 h-4 text-muted-foreground ml-2 shrink-0" />
          <Input
            value={inputVal}
            onChange={(e) => {
              const val = e.target.value;
              setInputVal(val);
              if (!val.trim()) {
                setHasSearched(false);
                setSearchResults([]);
              }
            }}
            placeholder={t('Ketik username atau nama, lalu tekan Enter...')}
            className="border-0 bg-transparent shadow-none focus-visible:ring-0 text-xs px-2.5 h-8 placeholder:text-muted-foreground/60 flex-1 text-foreground"
            autoFocus
          />
          <Button
            type="submit"
            disabled={!inputVal.trim() || isSearching}
            className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs h-8 px-4 shrink-0 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : t('Cari')}
          </Button>
        </div>
        <div className="mt-2">
          <Input
            value={introNote}
            onChange={(e) => setIntroNote(e.target.value.slice(0, 200))}
            placeholder={t('Pesan perkenalan opsional (ditampilkan jika penerima mengizinkan pesan personalisasi)...')}
            className="h-8 text-xs bg-card/60 border-border/70 placeholder:text-muted-foreground/60"
          />
        </div>
      </form>

      {/* Results Section */}
      {isSearching ? (
        <div className="flex flex-col items-center justify-center py-12 text-center gap-2 text-muted-foreground">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <p className="text-xs">{t('Mencari pengguna...')}</p>
        </div>
      ) : hasSearched ? (
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {t('Hasil Pencarian')} ({searchResults.length})
            </h3>
            {searchResults.length > 0 && (
              <span className="text-2xs text-muted-foreground">
                {t('Pilih pengguna di bawah untuk mengirim permintaan pertemanan')}
              </span>
            )}
          </div>

          {searchResults.length === 0 ? (
            <EmptyState
              compact
              icon={<AlertCircle className="w-6 h-6 stroke-[1.8] text-primary/80" />}
              title={t('Pengguna Tidak Ditemukan')}
              description={`${t('Tidak ada pengguna yang cocok dengan nama atau username')} "${searchedQuery || inputVal}". ${t('Coba periksa kembali ejaannya.')}`}
            />
          ) : (
            <div className="space-y-2">
              {searchResults.map((user) => {
                const isMe = currentUser && (user.id === currentUser.id || user.email === currentUser.email);
                const isFriend = isUserFriend(user);
                const isPending = isUserPending(user);
                const isSendingThis = sendingId === user.id;

                return (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-card border border-border/60 hover:border-primary/30 transition-all shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-3">
                      <Avatar className="w-10 h-10 shrink-0 border border-border/50">
                        {user.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
                        <AvatarFallback className="text-xs font-bold bg-primary/10 text-primary">
                          {user.name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <DisplayNameText
                          as="p"
                          name={user.name}
                          userId={user.id}
                          className="text-xs font-semibold text-foreground truncate"
                        />
                        <p className="text-2xs text-muted-foreground truncate">
                          {formatUsername(user.username || user.email?.split('@')[0] || user.id.slice(0, 8))}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isMe ? (
                        <span className="text-2xs font-medium text-muted-foreground/70 px-2.5 py-1 bg-muted/40 rounded-md border border-border/40">
                          {t('Akun Anda')}
                        </span>
                      ) : isFriend ? (
                        <span className="text-2xs font-medium text-primary px-3 py-1 bg-primary/10 rounded-md border border-primary/20 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5" />
                          {t('Sudah Berteman')}
                        </span>
                      ) : isPending ? (
                        <span className="text-2xs font-medium text-warning-text px-3 py-1 bg-warning/10 rounded-md border border-warning/20 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5" />
                          {t('Permintaan Terkirim')}
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => handleSendRequest(user)}
                          disabled={isSendingThis || isAddingFriend}
                          className="h-8 px-3.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer transition-all shadow-2xs"
                        >
                          {isSendingThis ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <>
                              <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                              {t('Tambahkan Teman')}
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          <Separator className="my-8" />
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-3">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="text-sm font-semibold text-foreground mb-1">
              {t('Mulai berteman di Anticeil!')}
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
              {t(
                'Ketik username atau nama teman di atas, lalu tekan Enter untuk mencari dan mengirim permintaan pertemanan.'
              )}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
