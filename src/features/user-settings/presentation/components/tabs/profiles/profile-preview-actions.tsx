import { MessageSquare, Store, MoreHorizontal, Share2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { ShareProfileDialog } from '@/features/profile/presentation/components/share-profile-dialog';

interface ProfilePreviewActionsProps {
  currentUserName: string;
  userId?: string;
  displayAvatar: string | null;
  onOpenShop?: () => void;
  isShareModalOpen: boolean;
  setIsShareModalOpen: (open: boolean) => void;
  onShareProfile: () => void;
  onCopyUserId: () => void;
}

export function ProfilePreviewActions({
  currentUserName,
  userId,
  displayAvatar,
  onOpenShop,
  isShareModalOpen,
  setIsShareModalOpen,
  onShareProfile,
  onCopyUserId,
}: ProfilePreviewActionsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-2 mt-4">
      <Button
        size="sm"
        variant="teal"
        onClick={() => toast.info(t('Pratinjau profil: Tombol ini memungkinkan pengguna lain mengirim pesan langsung ke akun Anda.'))}
        className="flex-1 text-xs h-8 font-semibold cursor-pointer"
      >
        <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
        {t('Pesan')}
      </Button>

      {/* Shop Button */}
      <Tooltip delayDuration={150}>
        <TooltipTrigger asChild>
          <Button
            size="sm"
            variant="tealSecondary"
            onClick={() => {
              if (onOpenShop) {
                onOpenShop();
              } else {
                window.history.pushState({}, '', '/shop');
                window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'shop' }));
                window.dispatchEvent(new CustomEvent('anticeil:close-all-modals'));
              }
              toast.success(t('Membuka Shop & Aksesori Profil! 🏪'));
            }}
            className="h-8 px-2.5 cursor-pointer rounded-lg hover:bg-secondary transition-all"
            aria-label={t('Shop')}
          >
            <Store className="w-3.5 h-3.5" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-semibold">
          {t('Shop')}
        </TooltipContent>
      </Tooltip>

      {/* Three Dots More Menu Button */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant="tealSecondary"
            className="h-8 px-2.5 cursor-pointer rounded-lg hover:bg-secondary transition-all data-[state=open]:bg-secondary"
            aria-label={t('Opsi Lainnya')}
            title={t('Opsi Lainnya')}
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          side="bottom"
          sideOffset={6}
          className="w-48 p-1.5 rounded-xl border border-border/80 bg-popover shadow-2xl z-[150]"
        >
          <DropdownMenuItem
            onClick={onShareProfile}
            className="flex items-center gap-2 px-2.5 py-2 text-xs font-medium cursor-pointer rounded-lg hover:bg-accent transition-colors"
          >
            <Share2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <span>{t('Bagikan Profil')}</span>
          </DropdownMenuItem>

          <DropdownMenuSeparator className="my-1 bg-border/60" />

          <DropdownMenuItem
            onClick={onCopyUserId}
            className="flex items-center gap-2 px-2.5 py-2 text-xs font-medium cursor-pointer rounded-lg hover:bg-accent transition-colors"
          >
            <span className="size-4 rounded-[4px] bg-muted/80 text-[9px] font-black flex items-center justify-center text-muted-foreground shrink-0 border border-border/50">
              ID
            </span>
            <span>{t('Salin ID Pengguna')}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Share Profile Modal Dialog (1:1 Discord fullstack) */}
      <ShareProfileDialog
        open={isShareModalOpen}
        onOpenChange={setIsShareModalOpen}
        profileUser={{
          id: userId,
          name: currentUserName,
          username: currentUserName.toLowerCase().replace(/\s+/g, '_'),
          avatar: displayAvatar,
        }}
      />
    </div>
  );
}
