import { Pencil, X, Settings, Share2, MessageSquare } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import { useTranslation } from '@/core/i18n/index';
import type { UserProfileDialogModel } from '@/shared/ui/profile/use-user-profile-dialog';

interface UserProfileTopRightActionsProps {
  isSelfMode: boolean;
  onOpenEditProfile?: () => void;
  onClose: () => void;
}

export function UserProfileTopRightActions({
  isSelfMode,
  onOpenEditProfile,
  onClose,
}: UserProfileTopRightActionsProps) {
  const { t } = useTranslation();
  return (
    <>
      {isSelfMode && onOpenEditProfile && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => {
                onClose();
                onOpenEditProfile();
              }}
              className="size-7 rounded-full bg-scrim/75 hover:bg-scrim text-scrim-foreground border border-scrim-border backdrop-blur-xs cursor-pointer shadow-xs"
            >
              <Pencil className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {t('Edit Profil')}
          </TooltipContent>
        </Tooltip>
      )}
      <Button
        variant="secondary"
        size="icon"
        onClick={onClose}
        className="size-7 rounded-full bg-scrim/75 hover:bg-scrim text-scrim-foreground border border-scrim-border backdrop-blur-xs cursor-pointer shadow-xs"
        title={t('Tutup')}
      >
        <X className="size-3.5" />
      </Button>
    </>
  );
}

interface UserProfileDialogFooterProps {
  isSelfMode: boolean;
  onOpenEditProfile?: () => void;
  onOpenSettings?: (section?: string) => void;
  onClose: () => void;
  targetUserId: string;
  onOpenShare?: () => void;
  showDmAction: boolean;
  onStartDM?: (member: any) => void;
  peerMemberPayload: UserProfileDialogModel['peerMemberPayload'];
}

export function UserProfileDialogFooter({
  isSelfMode,
  onOpenEditProfile,
  onOpenSettings,
  onClose,
  targetUserId,
  onOpenShare,
  showDmAction,
  onStartDM,
  peerMemberPayload,
}: UserProfileDialogFooterProps) {
  const { t } = useTranslation();
  return (
    <>
      {isSelfMode ? (
    <div className="p-2.5 bg-card/90 border-t border-border/60 flex items-center gap-2">
      {onOpenEditProfile && (
        <Button
          size="sm"
          onClick={() => {
            onClose();
            onOpenEditProfile();
          }}
          className="flex-1 h-8 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-xs"
        >
          <Pencil className="size-3.5" />
          <span>{t('Edit Profil')}</span>
        </Button>
      )}

      {onOpenSettings && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            onClose();
            onOpenSettings('account');
          }}
          className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          title={t('Buka Pengaturan Akun')}
        >
          <Settings className="size-3.5" />
        </Button>
      )}

      {targetUserId && onOpenShare && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenShare}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label={t('Bagikan Pengguna')}
            >
              <Share2 className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            {t('Bagikan Pengguna')}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
      ) : showDmAction && onStartDM ? (
    <div className="p-2.5 bg-card/90 border-t border-border/60 flex items-center gap-2">
      <Button
        size="sm"
        onClick={() => {
          onClose();
          onStartDM(peerMemberPayload);
        }}
        className="flex-1 h-8 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-xs"
      >
        <MessageSquare className="size-3.5" />
        <span>{t('Kirim Pesan')}</span>
      </Button>
      {targetUserId && onOpenShare && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              onClick={onOpenShare}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label={t('Bagikan Pengguna')}
            >
              <Share2 className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            {t('Bagikan Pengguna')}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
      ) : null}
    </>
  );
}
