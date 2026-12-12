import {
  Shapes,
  Sparkles,
  MoreHorizontal,
  Monitor,
  MonitorOff,
  UserPlus,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

export interface CallControlsOptionsMenuProps {
  isScreenSharing: boolean;
  activeAppId: string | null;
  onToggleScreenShare: () => void;
  onOpenAppLauncher: () => void;
  onOpenSoundboard: () => void;
  onOpenInvite: () => void;
}

export function CallControlsOptionsMenu({
  isScreenSharing,
  activeAppId,
  onToggleScreenShare,
  onOpenAppLauncher,
  onOpenSoundboard,
  onOpenInvite,
}: CallControlsOptionsMenuProps) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="h-9 w-10 flex items-center justify-center rounded-lg text-foreground hover:bg-muted/60 transition-colors cursor-pointer relative"
          aria-label={t('Opsi Lainnya')}
        >
          <MoreHorizontal className="w-5 h-5" />
          {(isScreenSharing || activeAppId !== null) && (
            <span className="md:hidden absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary ring-2 ring-card" />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        side="top"
        sideOffset={12}
        className="w-56 p-1.5 rounded-xl bg-background border border-border shadow-2xl text-foreground z-50 animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="md:hidden space-y-0.5">
          <DropdownMenuItem
            onClick={onToggleScreenShare}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
          >
            {isScreenSharing ? (
              <>
                <MonitorOff className="w-4 h-4 text-primary shrink-0" />
                <span className="text-primary font-semibold">{t('Hentikan Berbagi Layar')}</span>
              </>
            ) : (
              <>
                <Monitor className="w-4 h-4 text-muted-foreground group-hover:text-accent-foreground shrink-0" />
                <span>{t('Berbagi Layar (Screen Share)')}</span>
              </>
            )}
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={onOpenAppLauncher}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
          >
            <Shapes
              className={cn(
                'w-4 h-4 shrink-0',
                activeAppId !== null ? 'text-primary' : 'text-muted-foreground group-hover:text-accent-foreground',
              )}
            />
            <div className="flex items-center justify-between flex-1 min-w-0">
              <span>{t('Aktivitas & Games')}</span>
              {activeAppId !== null && (
                <span className="text-xss bg-primary/20 text-primary px-1.5 py-0.5 rounded font-bold">
                  {t('Aktif')}
                </span>
              )}
            </div>
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={onOpenSoundboard}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
          >
            <Sparkles className="w-4 h-4 text-muted-foreground group-hover:text-accent-foreground shrink-0" />
            <span>{t('Soundboard & Efek Suara')}</span>
          </DropdownMenuItem>

          <DropdownMenuSeparator className="my-1 bg-border" />
        </div>

        <DropdownMenuItem
          onClick={onOpenInvite}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
        >
          <UserPlus className="w-4 h-4 text-muted-foreground group-hover:text-accent-foreground shrink-0" />
          <span>{t('Undang Teman ke Panggilan')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
