import { Plus, Users, Globe, UserPlus } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { CountBadge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';

export interface MiniRailSwitcherProps {
  isFriendsMode: boolean;
  friendModeBadge: string | number | null;
  serverModeBadge: string | number | null;
  onToggleMode: () => void;
  onOpenAddFriend?: () => void;
  handleCreate: () => void;
}

export function MiniRailSwitcher({
  isFriendsMode,
  friendModeBadge,
  serverModeBadge,
  onToggleMode,
  onOpenAddFriend,
  handleCreate,
}: MiniRailSwitcherProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="relative group w-full flex items-center justify-center">
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onToggleMode}
              className={cn(
                'group relative size-10 rounded-[14px] bg-sidebar-accent hover:bg-sidebar-accent/80 flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 font-bold',
                isFriendsMode ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
              aria-label={isFriendsMode ? t('Mode Teman. Klik untuk ganti ke Mode Colony') : t('Mode Colony. Klik untuk ganti ke Mode Teman')}
            >
              {isFriendsMode ? (
                <Users className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 text-foreground" />
              ) : (
                <Globe className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 text-muted-foreground group-hover:text-foreground" />
              )}

              <CountBadge
                count={isFriendsMode ? friendModeBadge : serverModeBadge}
                placement="corner"
              />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
            <div>{isFriendsMode ? t('Mode: Teman (Klik untuk Mode Colony)') : t('Mode: Colony (Klik untuk Mode Teman)')}</div>
            {(isFriendsMode ? friendModeBadge : serverModeBadge) && (
              <div className="text-xss text-destructive-text">
                {isFriendsMode ? friendModeBadge : serverModeBadge} {t('Belum dibaca')}
              </div>
            )}
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="relative group w-full flex items-center justify-center">
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={isFriendsMode ? onOpenAddFriend : handleCreate}
              className="group relative size-10 rounded-[14px] bg-sidebar-accent hover:bg-sidebar-accent/80 flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 font-bold text-muted-foreground hover:text-foreground"
            >
              {isFriendsMode ? (
                <UserPlus className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 text-muted-foreground group-hover:text-foreground" />
              ) : (
                <Plus className="w-5 h-5 transition-transform duration-200 group-hover:rotate-90 text-muted-foreground group-hover:text-foreground" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
            {isFriendsMode ? t('Tambah Teman Baru') : t('Buat Colony Baru')}
          </TooltipContent>
        </Tooltip>
      </div>
    </>
  );
}
