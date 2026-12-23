import { LogOut, Maximize2, Minus, PhoneOff, Radio } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { WindowRestoreIcon } from '@/shared/ui/window-restore-icon';
import { getAppBrand } from '@/shared/ui/profile/user-bottom-dock-app-brand.tsx';

interface UserBottomDockAntAppProps {
  selectedAntAppId?: string | null;
  isAntAppOpen?: boolean;
  isCallPiP?: boolean;
  activeCallChannelId?: string | null;
  activeCallChannelName?: string;
  activeColonyName?: string;
  isAntAppChannel: boolean;
  isStageChannel?: boolean;
  isFloating?: boolean;
  isFloatingMinimized?: boolean;
  onToggleFloating?: () => void;
  onReturnToCall?: () => void;
  onDisconnectCall?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function UserBottomDockAntApp({
  selectedAntAppId,
  isAntAppOpen,
  isCallPiP,
  activeCallChannelId,
  activeCallChannelName,
  activeColonyName,
  isAntAppChannel,
  isStageChannel = false,
  isFloating = false,
  isFloatingMinimized = false,
  onToggleFloating,
  onReturnToCall,
  onDisconnectCall,
  t,
}: UserBottomDockAntAppProps) {
  if (selectedAntAppId && (isAntAppOpen || isCallPiP || Boolean(activeCallChannelId))) {
    const brand = getAppBrand(selectedAntAppId);
    const currentAppTitle = brand?.title || selectedAntAppId;

    return (
      <div className="px-2 pt-2 pb-0">
        <div
          onClick={onReturnToCall}
          className="w-full px-2.5 py-2 rounded-lg bg-transparent hover:bg-sidebar-accent/50 border border-sidebar-border transition-all flex items-center justify-between gap-2.5 cursor-pointer group shadow-2xs"
          title={t('Klik untuk membuka aktivitas')}
        >
          {/* Left: App Icon & Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            {brand?.renderIcon()}

            {/* Middle: Title & Location */}
            <div className="flex flex-col min-w-0 text-left">
              <span className="text-xs sm:text-[13px] font-bold text-foreground leading-tight truncate group-hover:text-primary transition-colors">
                {t(currentAppTitle)}
              </span>
              <span className="text-2xs text-muted-foreground truncate leading-tight mt-0.5">
                {activeCallChannelName || t('general')} / {activeColonyName || t('Pesan Langsung')}
              </span>
            </div>
          </div>

          {/* Right: Floating Toggle / Leave Button */}
          <div className="flex shrink-0 items-center gap-0.5">
            {onToggleFloating && (
              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFloating();
                }}
                className="size-7 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent rounded-md transition-colors"
                title={
                  isFloating && !isFloatingMinimized
                    ? t('Jalankan di Latar Belakang')
                    : t('Jendela Mengambang')
                }
              >
                {isFloating && !isFloatingMinimized ? (
                  <Minus className="size-4" />
                ) : (
                  <WindowRestoreIcon className="size-4" />
                )}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onDisconnectCall?.();
              }}
              className="size-7 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent rounded-md transition-colors shrink-0"
              title={t('Tinggalkan Aktivitas')}
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (activeCallChannelId) {
    return (
      <div className="px-2 pt-2 pb-0">
        <div
          onClick={onReturnToCall}
          className="w-full px-2.5 py-1.5 rounded-[8px] bg-sidebar-accent/50 hover:bg-sidebar-accent/80 border border-sidebar-border transition-all flex items-center justify-between cursor-pointer group shadow-2xs animate-in slide-in-from-bottom-2"
          title={t('Kembali ke Layar Panggilan')}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Radio className="size-3.5 text-success-text animate-pulse shrink-0" />
            <div className="flex flex-col min-w-0 text-left">
              <span className="text-2xs font-bold text-success-text transition-colors leading-tight">
                {isAntAppChannel
                  ? t('Aktivitas Berjalan')
                  : isStageChannel
                    ? t('Stage Terhubung')
                    : t('Voice Terhubung')}
              </span>
              <span className="text-xss text-muted-foreground truncate">
                {activeCallChannelName || t('Panggilan')} / {activeColonyName || t('Workspace')}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onReturnToCall?.();
              }}
              className="size-6 text-muted-foreground hover:text-foreground"
              title={t('Kembali ke Layar Panggilan')}
            >
              <Maximize2 className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onDisconnectCall?.();
              }}
              className="size-6 text-destructive-text hover:text-destructive-text hover:bg-destructive/15"
              title={t('Putus Panggilan')}
            >
              <PhoneOff className="size-3.5" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
