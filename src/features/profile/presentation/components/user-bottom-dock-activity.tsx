import { LogOut, Maximize2, PhoneOff, Radio } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { getAppBrand } from '@/features/profile/presentation/components/user-bottom-dock-app-brand';

interface UserBottomDockActivityProps {
  selectedActivityAppId?: string | null;
  isActivityOpen?: boolean;
  isCallPiP?: boolean;
  activeCallChannelId?: string | null;
  activeCallChannelName?: string;
  activeColonyName?: string;
  isActivityChannel: boolean;
  onReturnToCall?: () => void;
  onDisconnectCall?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function UserBottomDockActivity({
  selectedActivityAppId,
  isActivityOpen,
  isCallPiP,
  activeCallChannelId,
  activeCallChannelName,
  activeColonyName,
  isActivityChannel,
  onReturnToCall,
  onDisconnectCall,
  t,
}: UserBottomDockActivityProps) {
  if (selectedActivityAppId && (isActivityOpen || isCallPiP || Boolean(activeCallChannelId))) {
    const brand = getAppBrand(selectedActivityAppId);
    const currentAppTitle = brand?.title || selectedActivityAppId;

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

          {/* Right: Disconnect / Leave Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              onDisconnectCall?.();
            }}
            className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent rounded-md transition-colors shrink-0"
            title={t('Tinggalkan Aktivitas')}
          >
            <LogOut className="w-4 h-4" />
          </Button>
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
            <Radio className="w-3.5 h-3.5 text-success-text animate-pulse shrink-0" />
            <div className="flex flex-col min-w-0 text-left">
              <span className="text-2xs font-bold text-success-text transition-colors leading-tight">
                {isActivityChannel ? t('Aktivitas Berjalan') : t('Voice Terhubung')}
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
              className="h-6 w-6 text-muted-foreground hover:text-foreground"
              title={t('Kembali ke Layar Panggilan')}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onDisconnectCall?.();
              }}
              className="h-6 w-6 text-destructive-text hover:text-destructive-text hover:bg-destructive/15"
              title={t('Putus Panggilan')}
            >
              <PhoneOff className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
