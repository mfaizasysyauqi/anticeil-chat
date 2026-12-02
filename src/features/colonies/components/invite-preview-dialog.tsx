import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert, Users, LogIn } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ColonyIcon } from './colony-icon';
import { colonyApi } from '../api/colonies-api';
import type { ColonyInvitePreview } from '@/chat/chat-types';

export interface InvitePreviewDialogProps {
  inviteCode: string | null;
  onClose: () => void;
  currentUser: any;
  isJoining: boolean;
  onAcceptInvite: (code: string) => Promise<void> | void;
  t: (key: string) => string;
}

/** Displays live backend metadata for an invite link before joining. */
export function InvitePreviewDialog({
  inviteCode,
  onClose,
  currentUser,
  isJoining,
  onAcceptInvite,
  t,
}: InvitePreviewDialogProps) {
  const [loadedState, setLoadedState] = useState<{
    key: string;
    preview: ColonyInvitePreview;
  } | null>(null);

  const requestKey = inviteCode ? `${inviteCode}:${currentUser?.id || 'guest'}` : '';

  useEffect(() => {
    if (!inviteCode) return;
    let mounted = true;
    const keyForReq = `${inviteCode}:${currentUser?.id || 'guest'}`;
    colonyApi.getInvite(inviteCode).then((res) => {
      if (mounted) {
        setLoadedState({ key: keyForReq, preview: res });
      }
    });
    return () => {
      mounted = false;
    };
  }, [inviteCode, currentUser?.id]);

  const loading = Boolean(inviteCode) && loadedState?.key !== requestKey;
  const preview = loadedState?.key === requestKey ? loadedState.preview : null;

  const handleDismiss = () => {
    try {
      sessionStorage.removeItem('anticeil_pending_invite');
      sessionStorage.removeItem('anticeil_auto_join_invite');
      const url = new URL(window.location.href);
      if (url.pathname.toLowerCase().startsWith('/invite') || url.searchParams.has('invite')) {
        url.searchParams.delete('invite');
        const targetPath = url.pathname.toLowerCase().startsWith('/invite') ? '/ai' : url.pathname;
        window.history.replaceState({}, '', targetPath + (url.search ? url.search : ''));
      }
    } catch {}
    onClose();
  };

  const handleLoginAndJoin = () => {
    if (!inviteCode) return;
    try {
      sessionStorage.setItem('anticeil_pending_invite', inviteCode);
      sessionStorage.setItem('anticeil_auto_join_invite', '1');
    } catch {}
    onClose();
    window.dispatchEvent(
      new CustomEvent('anticeil_open_auth_dialog', {
        detail: {
          title: preview?.colony?.name
            ? `${t('Gabung ke')} ${preview.colony.name}`
            : t('Gabung Colony & Komunitas'),
          desc: t('Masuk terlebih dahulu untuk menerima tautan undangan colony ini.'),
        },
      }),
    );
  };

  const colony = preview?.colony;
  const canJoin = Boolean(preview && (preview.valid || preview.alreadyMember));

  return (
    <Dialog open={Boolean(inviteCode)} onOpenChange={(open) => !open && handleDismiss()}>
      <DialogContent size="sm" className="bg-card border-border text-foreground overflow-hidden p-0">
        {loading ? (
          <div className="p-8 flex flex-col items-center justify-center gap-3 text-xs text-muted-foreground">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
            <span>{t('Memeriksa validitas tautan undangan...')}</span>
          </div>
        ) : colony ? (
          <>
            <div className="h-20 w-full bg-gradient-to-r from-indigo-600/80 via-primary/70 to-purple-600/80 relative">
              {colony.serverBannerUrl && (
                <img
                  src={colony.serverBannerUrl}
                  alt={colony.name}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="px-6 pb-6 -mt-8 relative space-y-4">
              <div className="flex items-end gap-3.5">
                <div className="size-16 rounded-2xl border-4 border-card bg-card shadow-lg overflow-hidden shrink-0">
                  <ColonyIcon hub={colony} className="w-full h-full rounded-xl" />
                </div>
                <div className="min-w-0 flex-1 pt-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {preview?.inviterName
                      ? `${preview.inviterName} ${t('mengundang Anda bergabung')}`
                      : t('Undangan Colony')}
                  </p>
                  <DialogHeader className="text-left space-y-0.5 p-0">
                    <DialogTitle className="text-lg font-bold text-foreground truncate">
                      {colony.name}
                    </DialogTitle>
                    {colony.description && (
                      <DialogDescription className="text-xs text-muted-foreground line-clamp-2">
                        {colony.description}
                      </DialogDescription>
                    )}
                  </DialogHeader>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border/60 font-medium text-foreground">
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  {colony.membersCount || 1} {t('Anggota')}
                </span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-muted/40 border border-border/50 font-mono text-[11px]">
                  {preview?.code || inviteCode}
                </span>
                {preview?.alreadyMember && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-semibold text-[11px]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('Sudah Bergabung')}
                  </span>
                )}
              </div>

              {!canJoin && preview?.message && (
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{preview.message}</span>
                </div>
              )}

              <DialogFooter className="gap-2 sm:justify-end pt-1">
                <Button variant="outline" size="sm" onClick={handleDismiss} className="text-xs">
                  {t('Batal')}
                </Button>
                {!currentUser && canJoin ? (
                  <Button size="sm" onClick={handleLoginAndJoin} className="text-xs font-semibold gap-1.5">
                    <LogIn className="w-3.5 h-3.5" />
                    {t('Masuk untuk Bergabung')}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={!canJoin || isJoining}
                    onClick={() => onAcceptInvite(preview?.code || inviteCode!)}
                    className="text-xs font-semibold"
                  >
                    {isJoining ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        {t('Memproses...')}
                      </>
                    ) : preview?.alreadyMember ? (
                      t('Buka Colony')
                    ) : (
                      t('Terima Undangan & Gabung')
                    )}
                  </Button>
                )}
              </DialogFooter>
            </div>
          </>
        ) : (
          <div className="p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl bg-destructive/15 border border-destructive/30 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-destructive" />
              </div>
              <DialogHeader className="text-left space-y-1 p-0">
                <DialogTitle className="text-base font-bold text-foreground">
                  {t('Undangan Tidak Valid')}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  {preview?.message || t('Tautan undangan ini tidak ditemukan, kedaluwarsa, atau sudah dicabut.')}
                </DialogDescription>
              </DialogHeader>
            </div>
            <DialogFooter>
              <Button variant="outline" size="sm" onClick={handleDismiss} className="text-xs">
                {t('Tutup')}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
