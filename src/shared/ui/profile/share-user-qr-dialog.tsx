import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, QrCode, ScanLine, Share2, UserPlus } from 'lucide-react';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { cn, formatUsername } from '@/shared/utils/index';
import { friendsApi } from '@/shared/api/friends/friends-api';
import { profileApi } from '@/shared/api/profile/profile-api';
import type { FriendMember } from '@/shared/contracts/friends/index';
import { useAddFriendQr, type QrMode } from '@/shared/ui/friends/use-add-friend-qr.ts';
import {
  AddFriendQrScanPanel,
  AddFriendQrShowPanel,
} from '@/shared/ui/friends/add-friend-qr-panels.tsx';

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

export interface ShareUserQrDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  displayName: string;
  username?: string | null;
  currentUserId?: string;
  onSendFriendRequest?: (target: { username: string; userId?: string }) => Promise<void> | void;
}

export function ShareUserQrDialog({
  open,
  onOpenChange,
  userId,
  displayName,
  username,
  currentUserId,
  onSendFriendRequest,
}: ShareUserQrDialogProps) {
  const { t } = useTranslation();
  const [qrMode, setQrMode] = useState<QrMode>('show');
  const [resolvedUser, setResolvedUser] = useState<FriendMember | null>(null);
  const [isResolving, setIsResolving] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [hasSent, setHasSent] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const resolvingRef = useRef(false);

  const myHandle = (username || '').replace(/^@+/, '') || userId;
  const myQrPayload = `anticeil:friend:${myHandle}`;

  useEffect(() => {
    if (!open) return;
    setQrMode('show');
    setResolvedUser(null);
    setHasSent(false);
    setCopiedId(false);
    resolvingRef.current = false;
  }, [open]);

  const performSearch = useCallback(
    async (rawTerm: string) => {
      if (resolvingRef.current) return;
      const handle = extractFriendHandle(rawTerm);
      if (!handle) {
        toast.error(t('Pengguna tidak ditemukan.'));
        return;
      }
      resolvingRef.current = true;
      setIsResolving(true);
      setResolvedUser(null);
      setHasSent(false);
      let settled = false;
      try {
        const results = await friendsApi.searchUsers(handle);
        const match =
          results.find((u) => u.username?.toLowerCase() === handle.toLowerCase()) || results[0];
        let resolved: FriendMember | null = match || null;

        if (!resolved) {
          const profile = await profileApi.getProfile(handle).catch(() => null);
          if (profile?.username) {
            resolved = {
              id: handle,
              name: profile.displayName || profile.username,
              username: profile.username,
              avatar: profile.avatarUrl || null,
            };
          }
        }

        if (!resolved) {
          toast.error(t('Pengguna tidak ditemukan.'));
          return;
        }
        if (currentUserId && String(resolved.id) === String(currentUserId)) {
          toast.info(t('Ini adalah QR Code Anda sendiri.'));
          return;
        }
        settled = true;
        setResolvedUser(resolved);
      } catch {
        toast.error(t('Pengguna tidak ditemukan.'));
      } finally {
        if (!settled) resolvingRef.current = false;
        setIsResolving(false);
      }
    },
    [currentUserId, t],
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

  const activeTab = qrMode === 'show' ? 'show' : 'scan';

  const handleCopyPayload = () => {
    navigator.clipboard?.writeText(myQrPayload);
    setQrCopied(true);
    toast.success(t('Kode teman disalin!'));
    setTimeout(() => setQrCopied(false), 2000);
  };

  const handleCopyId = () => {
    if (!userId) return;
    navigator.clipboard?.writeText(userId);
    setCopiedId(true);
    toast.success(t('ID Pengguna berhasil disalin!'));
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleSendFriendRequest = async () => {
    if (!resolvedUser || isSending || hasSent) return;
    setIsSending(true);
    try {
      const targetUsername = resolvedUser.username || resolvedUser.name;
      if (onSendFriendRequest) {
        await onSendFriendRequest({ username: targetUsername, userId: resolvedUser.id });
      } else {
        await friendsApi.sendFriendRequest(targetUsername, resolvedUser.id);
        toast.success(t('Permintaan pertemanan terkirim ke') + ` ${resolvedUser.name}!`);
      }
      setHasSent(true);
    } catch {
      toast.error(t('Gagal mengirim permintaan pertemanan'));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <MediumDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<Share2 className="size-4 text-primary shrink-0" />}
      title={t('Bagikan Pengguna')}
      description={t(
        'Pindai QR Code teman untuk menambahkannya sebagai teman, atau tunjukkan QR Code pengguna ini beserta ID-nya untuk dibagikan.',
      )}
      className="z-[120]"
    >
      <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted/50 border border-border">
        <button
          type="button"
          onClick={() => setQrMode('show')}
          className={cn(
            'flex items-center justify-center gap-1.5 h-8 rounded-md text-xs font-semibold cursor-pointer transition-colors',
            activeTab === 'show'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <QrCode className="size-3.5" />
          <span>{t('QR Code')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            resolvingRef.current = false;
            setQrMode('scan');
          }}
          className={cn(
            'flex items-center justify-center gap-1.5 h-8 rounded-md text-xs font-semibold cursor-pointer transition-colors',
            activeTab === 'scan'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <ScanLine className="size-3.5" />
          <span>{t('Pindai QR Code')}</span>
        </button>
      </div>

      {activeTab === 'show' ? (
        <AddFriendQrShowPanel
          qrDataUrl={qrDataUrl}
          qrCopied={qrCopied}
          onCopy={handleCopyPayload}
          currentUser={{ id: userId, name: displayName }}
          myHandle={myHandle}
        />
      ) : (
        <div className="space-y-3">
          <AddFriendQrScanPanel
            scanError={scanError}
            videoRef={videoRef}
            fileInputRef={fileInputRef}
            handleScanImageFile={handleScanImageFile}
            manualQrInput={manualQrInput}
            setManualQrInput={(value) => {
              setManualQrInput(value);
              resolvingRef.current = false;
            }}
            performSearch={performSearch}
          />

          {isResolving && (
            <div className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              <span>{t('Mencari pengguna...')}</span>
            </div>
          )}

          {resolvedUser && !isResolving && (
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl border border-border bg-muted/30">
              <div className="size-9 rounded-full bg-muted border border-border flex items-center justify-center shrink-0 overflow-hidden font-bold text-xs text-foreground">
                {resolvedUser.avatar ? (
                  <img src={resolvedUser.avatar} alt={resolvedUser.name} className="size-full object-cover" />
                ) : (
                  (resolvedUser.name || 'U').slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-foreground truncate">
                  <DisplayNameText name={resolvedUser.name} userId={resolvedUser.id} />
                </div>
                {resolvedUser.username && (
                  <div className="text-2xs text-muted-foreground truncate">
                    {formatUsername(resolvedUser.username)}
                  </div>
                )}
              </div>
              <Button
                type="button"
                size="sm"
                disabled={isSending || hasSent}
                onClick={handleSendFriendRequest}
                className="h-8 px-3 text-xs font-semibold gap-1.5 bg-primary text-primary-foreground cursor-pointer shrink-0 disabled:opacity-60"
              >
                {isSending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : hasSent ? (
                  <Check className="size-3.5" />
                ) : (
                  <UserPlus className="size-3.5" />
                )}
                <span>{hasSent ? t('Permintaan Terkirim') : t('Tambah Teman')}</span>
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="space-y-1.5 border-t border-border/60 pt-3">
        <label
          htmlFor="share-user-id-input"
          className="text-2xs font-semibold uppercase tracking-wide text-muted-foreground"
        >
          {t('ID Pengguna')}
        </label>
        <div className="flex items-center gap-1.5">
          <Input
            id="share-user-id-input"
            readOnly
            value={userId}
            onFocus={(e) => e.target.select()}
            className="h-8 text-xs font-mono bg-muted/40 border-border flex-1 min-w-0"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleCopyId}
            title={t('Salin ID Pengguna')}
            aria-label={t('Salin ID Pengguna')}
            className="size-8 shrink-0 cursor-pointer"
          >
            {copiedId ? <Check className="size-3.5 text-success-text" /> : <Copy className="size-3.5" />}
          </Button>
        </div>
      </div>
    </MediumDialog>
  );
}
