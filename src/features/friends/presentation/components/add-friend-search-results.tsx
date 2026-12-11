import { Sparkles, Loader2, AlertCircle, UserPlus, Check, UserCheck } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { formatUsername } from '@/shared/utils/index';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import type { FriendMember, FriendRequest } from '@/features/friends/domain/entities/index';

interface AddFriendSearchResultsProps {
  isSearching: boolean;
  hasSearched: boolean;
  searchResults: FriendMember[];
  query: string;
  searchedQuery: string;
  currentUser?: { id?: string; email?: string } | null;
  allFriends: FriendMember[];
  friendRequests: FriendRequest[];
  sentMap: Record<string, boolean>;
  sendingId: string | null;
  isAddingFriend: boolean;
  handleSendRequest: (user: FriendMember) => Promise<void>;
}

export function AddFriendSearchResults({
  isSearching,
  hasSearched,
  searchResults,
  query,
  searchedQuery,
  currentUser,
  allFriends,
  friendRequests,
  sentMap,
  sendingId,
  isAddingFriend,
  handleSendRequest,
}: AddFriendSearchResultsProps) {
  const { t } = useTranslation();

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

  if (isSearching) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center gap-2 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <p className="text-xs">{t('Mencari pengguna...')}</p>
      </div>
    );
  }

  if (hasSearched && searchResults.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
        <div className="w-12 h-12 rounded-xl bg-muted/40 flex items-center justify-center mb-2.5">
          <AlertCircle className="w-6 h-6 text-muted-foreground/60" />
        </div>
        <h4 className="text-xs font-semibold text-foreground mb-1">{t('Pengguna Tidak Ditemukan')}</h4>
        <p className="text-2xs max-w-xs leading-relaxed text-muted-foreground/80">
          {t('Tidak ada pengguna yang cocok dengan nama atau username')} "{searchedQuery || query}". {t('Coba periksa kembali ejaannya.')}
        </p>
      </div>
    );
  }

  if (hasSearched && searchResults.length > 0) {
    return (
      <div className="space-y-1.5">
        <p className="text-2xs font-bold text-muted-foreground uppercase tracking-wider px-1 pb-1">
          {t('Hasil Pencarian')} ({searchResults.length})
        </p>
        {searchResults.map((user) => {
          const isMe = currentUser && (user.id === currentUser.id || user.email === currentUser.email);
          const isFriend = isUserFriend(user);
          const isPending = isUserPending(user);
          const isSendingThis = sendingId === user.id;

          return (
            <div
              key={user.id}
              className="flex items-center justify-between p-2 rounded-lg bg-card/80 hover:bg-accent/40 border border-border/40 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <Avatar className="w-9 h-9 shrink-0 border border-border/50">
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
                  <span className="text-2xs font-medium text-muted-foreground/70 px-2 py-1 bg-muted/40 rounded border border-border/40">
                    {t('Akun Anda')}
                  </span>
                ) : isFriend ? (
                  <span className="text-2xs font-medium text-primary px-2.5 py-1 bg-primary/10 rounded border border-primary/20 flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    {t('Teman')}
                  </span>
                ) : isPending ? (
                  <span className="text-2xs font-medium text-warning-text px-2.5 py-1 bg-warning/10 rounded border border-warning/20 flex items-center gap-1">
                    <UserCheck className="w-3 h-3" />
                    {t('Terkirim')}
                  </span>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => handleSendRequest(user)}
                    disabled={isSendingThis || isAddingFriend}
                    className="h-7 px-3 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer transition-all"
                  >
                    {isSendingThis ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <>
                        <UserPlus className="w-3 h-3 mr-1" />
                        {t('Tambah')}
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-5 text-center text-muted-foreground">
      <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-2">
        <Sparkles className="w-5 h-5" />
      </div>
      <p className="text-xs font-semibold text-foreground mb-0.5">{t('Mulai Mencari Teman')}</p>
      <p className="text-2xs max-w-xs leading-relaxed text-muted-foreground/80">
        {t('Ketik nama pengguna atau nama lengkap teman di kolom pencarian di atas, lalu tekan Enter atau klik Cari.')}
      </p>
    </div>
  );
}
