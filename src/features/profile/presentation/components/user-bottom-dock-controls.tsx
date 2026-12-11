import { ChevronUp, Headphones, Mic, MicOff, Settings } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { AudioDeviceMenu } from '@/features/voice/index';

interface UserBottomDockControlsProps {
  isMuted: boolean;
  setIsMuted: (muted: boolean) => void;
  isDeafened: boolean;
  setIsDeafened: (deafened: boolean) => void;
  onOpenSettings?: (section?: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function UserBottomDockControls({
  isMuted,
  setIsMuted,
  isDeafened,
  setIsDeafened,
  onOpenSettings,
  t,
}: UserBottomDockControlsProps) {
  return (
    <div className="flex items-center gap-0.5 text-muted-foreground shrink-0">
      {/* Mic Button with Input Device Chevron Menu */}
      <div className="flex items-center rounded-md hover:bg-sidebar-accent/60">
        <button
          type="button"
          onClick={() => {
            const next = !isMuted;
            setIsMuted(next);
            import('@/features/user-settings/utils/sound-preview')
              .then(({ playVoiceCue }) => playVoiceCue(next ? 'mute' : 'unmute'))
              .catch(() => {});
            window.dispatchEvent(
              new CustomEvent('anticeil_mute_changed', { detail: { isMuted: next } }),
            );
          }}
          className="h-7 w-6 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
          title={isMuted ? t('Bunyikan') : t('Bisu')}
        >
          {isMuted ? <MicOff className="w-3.5 h-3.5 text-destructive-text" /> : <Mic className="w-3.5 h-3.5" />}
        </button>
        <AudioDeviceMenu type="input" onOpenFullSettings={() => onOpenSettings?.('voice')}>
          <button
            type="button"
            className="h-7 w-4 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer pr-1"
            title={t('Pengaturan Perangkat Masukan')}
          >
            <ChevronUp className="w-3 h-3" />
          </button>
        </AudioDeviceMenu>
      </div>

      {/* Headphones Button with Output Device Chevron Menu */}
      <div className="flex items-center rounded-md hover:bg-sidebar-accent/60">
        <button
          type="button"
          onClick={() => {
            const next = !isDeafened;
            setIsDeafened(next);
            import('@/features/user-settings/utils/sound-preview')
              .then(({ playVoiceCue, setGlobalDeafenedState }) => {
                setGlobalDeafenedState(next);
                playVoiceCue(next ? 'deafen' : 'undeafen');
              })
              .catch(() => {});
          }}
          className="h-7 w-6 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
          title={isDeafened ? t('Batal Tulikan') : t('Tulikan')}
        >
          <Headphones className={cn('w-3.5 h-3.5', isDeafened && 'text-destructive-text')} />
        </button>
        <AudioDeviceMenu type="output" onOpenFullSettings={() => onOpenSettings?.('voice')}>
          <button
            type="button"
            className="h-7 w-4 flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer pr-1"
            title={t('Pengaturan Perangkat Keluaran')}
          >
            <ChevronUp className="w-3 h-3" />
          </button>
        </AudioDeviceMenu>
      </div>

      {/* Settings button */}
      <button
        type="button"
        onClick={() => onOpenSettings?.('account')}
        className="h-7 w-7 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/60 rounded-md cursor-pointer transition-colors"
        title={t('Pengaturan Pengguna')}
      >
        <Settings className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
