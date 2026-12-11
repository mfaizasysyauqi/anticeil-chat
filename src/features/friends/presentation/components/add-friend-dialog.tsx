import React, { useState, useCallback } from 'react';
import { UserPlus, Search, Loader2, QrCode, ScanLine } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { Input } from '@/shared/ui/input';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { friendsApi, deduplicateUsers } from '@/features/friends/data/datasources/friends-api';
import type { FriendMember, FriendRequest } from '@/features/friends/domain/entities/index';
import type { ColonyMember } from '@/features/chat/domain/entities/chat-types';
import { useAddFriendQr, type QrMode } from '@/features/friends/presentation/components/use-add-friend-qr';
import { AddFriendQrShowPanel, AddFriendQrScanPanel } from '@/features/friends/presentation/components/add-friend-qr-panels';
import { AddFriendSearchResults } from '@/features/friends/presentation/components/add-friend-search-results';

function extractFriendHandle(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('anticeil:friend:')) {
    return trimmed.slice('anticeil:friend:'.length).trim().replace(/^@/, '');
  }
  const usersMatch = trimmed.match(/\/users\/([^/?#]+)/i);
  if (usersMatch?.[1]) {
    return decodeURIComponent(usersMatch[1]).replace(/^@/, '');
  }
  return trimmed.replace(/^@/, '');
}

export interface AddFriendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddFriend: (username: string, userId?: string) => Promise<void> | void;
  isAddingFriend?: boolean;
  currentUser?: any;
  allFriends?: FriendMember[];
  friendRequests?: FriendRequest[];
  members?: ColonyMember[];
}

export function AddFriendDialog({
  open,
  onOpenChange,
  onAddFriend,
  isAddingFriend = false,
  currentUser,
  allFriends = [],
  friendRequests = [],
  members = [],
}: AddFriendDialogProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [searchedQuery, setSearchedQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchResults, setSearchResults] = useState<FriendMember[]>([]);
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [qrMode, setQrMode] = useState<QrMode>('none');

  const myHandle =
    currentUser?.username ||
    currentUser?.email?.split('@')[0] ||
    currentUser?.id ||
    'me';
  const myQrPayload = `anticeil:friend:${myHandle}`;

  const performSearch = useCallback(
    async (rawTerm: string) => {
      const clean = extractFriendHandle(rawTerm);
      if (!clean) return;

      setQrMode('none');
      setQuery(clean);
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
    },
    [allFriends, members],
  );

  const {
    qrDataUrl,
    qrCopied,
    setQrCopied,
    scanError,
    manualQrInput,
    setManualQrInput,
    videoRef,
    fileInputRef,
    handleScanImageFile,
  } = useAddFriendQr({
    open,
    qrMode,
    setQrMode,
    myQrPayload,
    performSearch,
    extractFriendHandle,
  });

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await performSearch(query);
  };

  const handleSendRequest = async (user: FriendMember) => {
    setSendingId(user.id);
    try {
      await onAddFriend(user.username || user.name, user.id);
      setSentMap((prev) => ({ ...prev, [user.id]: true }));
    } finally {
      setSendingId(null);
    }
  };

  const handleCopyQr = () => {
    navigator.clipboard?.writeText(myQrPayload);
    setQrCopied(true);
    toast.success(t('Kode teman disalin!'));
    setTimeout(() => setQrCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader className="pb-1 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <UserPlus className="w-5 h-5 text-primary" />
            <span>{t('Tambah Teman')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Cari nama pengguna atau nama lengkap teman untuk mengirim permintaan.')}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 flex items-center gap-2">
          <div className="flex items-center gap-1.5 shrink-0">
            <TopBarIconButton
              active={qrMode === 'show'}
              onClick={() => setQrMode((prev) => (prev === 'show' ? 'none' : 'show'))}
              className="h-10 w-10 rounded-lg"
              title={t('Tampilkan QR Code Saya')}
              aria-label={t('Tampilkan QR Code Saya')}
            >
              <QrCode className="w-4 h-4" />
            </TopBarIconButton>
            <TopBarIconButton
              active={qrMode === 'scan'}
              onClick={() => setQrMode((prev) => (prev === 'scan' ? 'none' : 'scan'))}
              className="h-10 w-10 rounded-lg"
              title={t('Pindai QR Code Teman')}
              aria-label={t('Pindai QR Code Teman')}
            >
              <ScanLine className="w-4 h-4" />
            </TopBarIconButton>
          </div>

          <form onSubmit={handleSearch} className="flex-1 min-w-0">
            <div className="relative flex items-center rounded-lg bg-background border border-border focus-within:border-primary/80 transition-colors p-1 shadow-2xs">
              <Search className="w-4 h-4 text-muted-foreground ml-2 shrink-0" />
              <Input
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  setQrMode('none');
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
                disabled={!query.trim() || isSearching}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs h-8 px-3.5 shrink-0 transition-all cursor-pointer disabled:opacity-50"
              >
                {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : t('Cari')}
              </Button>
            </div>
          </form>
        </div>

        <div className="mt-3 min-h-[140px] max-h-[320px] overflow-y-auto custom-scrollbar">
          {qrMode === 'show' ? (
            <AddFriendQrShowPanel
              qrDataUrl={qrDataUrl}
              qrCopied={qrCopied}
              onCopy={handleCopyQr}
              currentUser={currentUser}
              myHandle={myHandle}
            />
          ) : qrMode === 'scan' ? (
            <AddFriendQrScanPanel
              scanError={scanError}
              videoRef={videoRef}
              fileInputRef={fileInputRef}
              handleScanImageFile={handleScanImageFile}
              manualQrInput={manualQrInput}
              setManualQrInput={setManualQrInput}
              performSearch={performSearch}
            />
          ) : (
            <AddFriendSearchResults
              isSearching={isSearching}
              hasSearched={hasSearched}
              searchResults={searchResults}
              query={query}
              searchedQuery={searchedQuery}
              currentUser={currentUser}
              allFriends={allFriends}
              friendRequests={friendRequests}
              sentMap={sentMap}
              sendingId={sendingId}
              isAddingFriend={isAddingFriend}
              handleSendRequest={handleSendRequest}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
