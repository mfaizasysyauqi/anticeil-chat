import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert, Users, LogIn } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { SmartGifImage } from '@/shared/ui/smart-gif-image';
import { isAnimatedGifUrl } from '@/shared/utils/upload';
import { Button } from '@/shared/ui/button';
import { ColonyIcon } from './colony-icon';
import { colonyApi } from '../api/colonies-api';
import type { ColonyInvitePreview } from '@/features/chat/domain/entities/chat-types';

export interface InvitePreviewDialogProps {
  inviteCode: string | null;
  onClose: () => void;
  currentUser: any;
  isJoining: boolean;
  onAcceptInvite: (
    code: string,
    captchaProof?: { challengeToken?: string; challengeAnswer?: string },
  ) => Promise<{ captchaRequired?: boolean; challenge?: { challengeToken: string; prompt: string } } | void> | void;
  t: (key: string, params?: Record<string, any>) => string;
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
  const [challengeState, setChallengeState] = useState<{
    challengeToken: string;
    prompt: string;
  } | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState('');

  const handleTriggerJoin = async () => {
    if (!inviteCode) return;
    const res = await onAcceptInvite(
      preview?.code || inviteCode,
      challengeState ? { challengeToken: challengeState.challengeToken, challengeAnswer } : undefined,
    );
    if (res && typeof res === 'object' && res.captchaRequired && res.challenge) {
      setChallengeState(res.challenge);
      setChallengeAnswer('');
    } else {
      setChallengeState(null);
      setChallengeAnswer('');
    }
  };

  const requestKey = inviteCode ? `${inviteCode}:${currentUser?.id || 'guest'}` : '';

  useEffect(() => {
    if (!inviteCode) return;
    let mounted = true;
    const keyForReq = `${inviteCode}:${currentUser?.id || 'guest'}`;
    colonyApi.getInvite(inviteCode).then((res) => {
      if (!res?.colony) {
        try {
          sessionStorage.removeItem('anticeil_pending_invite');
          sessionStorage.removeItem('anticeil_auto_join_invite');
        } catch {}
      }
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
        const targetPath = url.pathname.toLowerCase().startsWith('/invite') ? '/applications' : url.pathname;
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

  if (loading) {
    return (
      <SmallDialog
        open={Boolean(inviteCode)}
        onClose={handleDismiss}
        variant="default"
        icon={<Loader2 className="w-5 h-5 animate-spin text-primary shrink-0" />}
        title={t('Undangan Colony')}
        description={t('Memeriksa validitas tautan undangan...')}
        footer={
          <Button variant="secondary" size="sm" onClick={handleDismiss} className="h-9 px-3.5 text-xs font-semibold cursor-pointer">
            {t('Batal')}
          </Button>
        }
      />
    );
  }

  if (!colony) {
    return (
      <SmallDialog
        open={Boolean(inviteCode)}
        onClose={handleDismiss}
        variant="destructive"
        icon={<ShieldAlert className="w-5 h-5 text-destructive shrink-0" />}
        title={t('Undangan Tidak Valid')}
        description={
          preview?.message ||
          t('Tautan undangan ini tidak ditemukan, kedaluwarsa, atau sudah dicabut.')
        }
        footer={
          <Button variant="secondary" size="sm" onClick={handleDismiss} className="h-9 px-4 text-xs font-semibold cursor-pointer">
            {t('Tutup')}
          </Button>
        }
      />
    );
  }

  const tier = colony.boostTier || 0;
  const inviteBanner =
    tier >= 1 &&
    colony.inviteBackgroundUrl &&
    (!isAnimatedGifUrl(colony.inviteBackgroundUrl) || tier >= 2)
      ? colony.inviteBackgroundUrl
      : null;

  return (
    <Dialog open={Boolean(inviteCode)} onOpenChange={(open) => !open && handleDismiss()}>
      <DialogContent size="sm" className="bg-card border-border text-foreground overflow-hidden p-0">
        <div className="h-24 w-full bg-gradient-to-r from-accent-indigo/80 via-primary/70 to-accent-purple/80 relative overflow-hidden">
          {inviteBanner && (
            <SmartGifImage
              src={inviteBanner}
              alt={colony.name}
              showGifBadge={false}
              className="w-full h-full object-cover"
            />
          )}
        </div>
        <div className="px-6 pb-6 -mt-8 relative space-y-4 min-w-0">
          <div className="flex items-end gap-3.5 min-w-0">
            <div className="size-16 rounded-2xl border-4 border-card bg-card shadow-lg overflow-hidden shrink-0">
              <ColonyIcon hub={colony} className="w-full h-full rounded-xl" />
            </div>
            <div className="min-w-0 flex-1 pt-2">
              <p className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                {preview?.inviterName
                  ? `${preview.inviterName} ${t('mengundang Anda bergabung')}`
                  : t('Undangan Colony')}
              </p>
              <DialogHeader className="text-left space-y-0.5 p-0 pr-0 min-w-0">
                <DialogTitle className="text-lg font-bold text-foreground truncate">
                  {colony.name}
                </DialogTitle>
                {colony.description && (
                  <DialogDescription className="text-xs text-muted-foreground line-clamp-2 break-words">
                    {colony.description}
                  </DialogDescription>
                )}
              </DialogHeader>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted/60 border border-border/60 font-medium text-foreground">
              <Users className="w-3.5 h-3.5 text-success-text" />
              {colony.membersCount || 1} {t('Anggota')}
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-muted/40 border border-border/50 font-mono text-2xs max-w-full truncate">
              {preview?.code || inviteCode}
            </span>
            {preview?.alreadyMember && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-success/15 border border-success/30 text-success-text font-semibold text-2xs">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t('Sudah Bergabung')}
              </span>
            )}
          </div>

          {!canJoin && preview?.message && (
            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-words min-w-0">{preview.message}</span>
            </div>
          )}

          {challengeState && (
            <div className="p-3 rounded-xl bg-warning/10 border border-warning/30 space-y-2">
              <p className="text-xs font-semibold text-warning-text flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                <span>{challengeState.prompt}</span>
              </p>
              <input
                type="text"
                value={challengeAnswer}
                onChange={(e) => setChallengeAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && challengeAnswer.trim()) {
                    e.preventDefault();
                    void handleTriggerJoin();
                  }
                }}
                placeholder={t('Masukkan jawaban verifikasi...')}
                className="w-full h-8 rounded-md border border-border bg-background px-2.5 text-xs text-foreground outline-none focus:ring-1 focus:ring-primary"
              />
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
                disabled={!canJoin || isJoining || (Boolean(challengeState) && !challengeAnswer.trim())}
                onClick={() => void handleTriggerJoin()}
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
      </DialogContent>
    </Dialog>
  );
}
