import { Pencil, X, Settings, Check, Copy, MessageSquare } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import { useTranslation } from '@/core/i18n/index';
import type { UserProfileDialogModel } from '@/features/profile/presentation/components/use-user-profile-dialog';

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
              className="h-7 w-7 rounded-full bg-scrim/75 hover:bg-scrim text-scrim-foreground border border-scrim-border backdrop-blur-xs cursor-pointer shadow-xs"
            >
              <Pencil className="w-3.5 h-3.5" />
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
        className="h-7 w-7 rounded-full bg-scrim/75 hover:bg-scrim text-scrim-foreground border border-scrim-border backdrop-blur-xs cursor-pointer shadow-xs"
        title={t('Tutup')}
      >
        <X className="w-3.5 h-3.5" />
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
  isCopiedId: boolean;
  handleCopyId: () => void;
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
  isCopiedId,
  handleCopyId,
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
          <Pencil className="w-3.5 h-3.5" />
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
          <Settings className="w-3.5 h-3.5" />
        </Button>
      )}

      {targetUserId && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyId}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {isCopiedId ? (
                <Check className="w-3.5 h-3.5 text-success-text" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            {t('Salin ID Pengguna')}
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
        <MessageSquare className="w-3.5 h-3.5" />
        <span>{t('Kirim Pesan')}</span>
      </Button>
      {targetUserId && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyId}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {isCopiedId ? (
                <Check className="w-3.5 h-3.5 text-success-text" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            {t('Salin ID Pengguna')}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
      ) : null}
    </>
  );
}
