import type { Dispatch, SetStateAction } from 'react';
import { Sparkles, Minus, X } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { MagneticFloatingCollapseButton } from '@/shared/ui/magnetic-floating-collapse-button';
import { gamesAppsApi } from '@/features/user-settings/data/datasources/games-apps-api';
import { useTranslation } from '@/core/i18n/i18n-context';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { CallParticipant } from '@/features/voice/domain/entities/index';
import { AtlasCopilotStage } from '@/features/voice/presentation/components/activities/atlas-copilot-stage';
import { isFloatingAiAppId, type FloatingAiPreset } from '@/features/voice/presentation/components/hooks/use-floating-ai-app';

export interface CallStageFloatingCopilotProps {
  channel: ColonyChannel;
  participants: CallParticipant[];
  isVisible: boolean;
  floatingPreset: FloatingAiPreset;
  isFloatingPopupOpen: boolean;
  setIsFloatingPopupOpen: Dispatch<SetStateAction<boolean>>;
  setFloatingAiApp: Dispatch<SetStateAction<'atlas-copilot' | null>>;
  activeAppId: string | null;
  onStopActivity: () => void;
  isTheaterMode: boolean;
}

export function CallStageFloatingCopilot({
  channel,
  participants,
  isVisible,
  floatingPreset,
  isFloatingPopupOpen,
  setIsFloatingPopupOpen,
  setFloatingAiApp,
  activeAppId,
  onStopActivity,
  isTheaterMode,
}: CallStageFloatingCopilotProps) {
  const { t } = useTranslation();
  return (
    <>
      {channel.type === 'voice' && !isTheaterMode && isVisible && (
        <MagneticFloatingCollapseButton
          onCollapse={() => setIsFloatingPopupOpen((v) => !v)}
          enableEscape={false}
          initialY={typeof window !== 'undefined' ? Math.max(100, window.innerHeight - 112) : 400}
          icon={<Sparkles className="w-5 h-5 text-accent-cyan-text pointer-events-none" />}
          tooltipText={t('Atlas Copilot (Klik untuk buka/minimize, drag ke tepi layar)')}
          className="border-accent-cyan/50 hover:border-accent-cyan"
        />
      )}

      {channel.type === 'voice' && !isTheaterMode && isVisible && (
        <div
          className={cn(
            'fixed md:absolute bottom-32 right-4 z-40 w-[440px] max-w-[calc(100vw-2rem)] h-[min(560px,calc(100vh-12rem))] rounded-2xl border border-border bg-background shadow-2xl overflow-hidden flex flex-col animate-in fade-in slide-in-from-bottom-3 duration-150',
            !isFloatingPopupOpen && 'hidden',
          )}
        >
          <div className="absolute top-2.5 right-2.5 z-50 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsFloatingPopupOpen(false)}
              className="w-7 h-7 rounded-lg bg-muted/80 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer transition-colors"
              title={t('Minimize ke Floating Button')}
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFloatingAiApp(null);
                setIsFloatingPopupOpen(false);
                if (isFloatingAiAppId(activeAppId)) {
                  onStopActivity();
                } else {
                  void gamesAppsApi.setActiveActivity(null);
                }
              }}
              className="w-7 h-7 rounded-lg bg-muted/80 hover:bg-destructive/20 text-muted-foreground hover:text-destructive flex items-center justify-center cursor-pointer transition-colors"
              title={t('Tutup Aplikasi')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 w-full overflow-hidden">
            <AtlasCopilotStage
              channel={channel}
              participants={participants}
              initialPreset={floatingPreset}
              isFloating={true}
            />
          </div>
        </div>
      )}
    </>
  );
}
