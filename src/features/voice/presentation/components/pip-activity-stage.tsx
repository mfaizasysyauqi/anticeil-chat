import { ArrowLeft, LogOut } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { useTranslation } from '@/core/i18n/index';
import type { DiscordAppDefinition } from '@/features/voice/data/voice-activities';
import { ActivityMonitorGraphic } from '@/features/voice/presentation/components/pip-activity-monitor-graphic';

export interface PiPActivityStageProps {
  currentActiveApp: DiscordAppDefinition;
  activeAppId: string;
  onTogglePiP: () => void;
  onEndCall: () => void;
  currentUserName: string;
  currentUser?: {
    imageUrl?: string | null;
    email?: string;
  } | null;
}

export function PiPActivityStage({
  currentActiveApp,
  activeAppId,
  onTogglePiP,
  onEndCall,
  currentUserName,
  currentUser,
}: PiPActivityStageProps) {
  const { t } = useTranslation();

  return (
    <div className="fixed bottom-4 right-4 z-50 w-[300px] sm:w-[320px] rounded-2xl bg-card border border-border text-foreground shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
      {/* Top Header: ← Watch Together */}
      <div className="h-10 px-3.5 pt-2 flex items-center justify-between select-none">
        <button
          type="button"
          onClick={onTogglePiP}
          className="flex items-center gap-2 hover:text-foreground transition-colors cursor-pointer text-left min-w-0 group"
          title={t('Kembali ke {{title}}', { title: currentActiveApp.title })}
        >
          <ArrowLeft className="w-4 h-4 text-muted-foreground group-hover:text-foreground group-hover:-translate-x-0.5 transition-transform shrink-0" />
          <span className="text-sm font-bold text-foreground truncate">
            {currentActiveApp.title}
          </span>
        </button>
      </div>

      {/* Center: Activity Illustration & Return Prompt */}
      <div
        onClick={onTogglePiP}
        className="px-4 py-3 flex flex-col items-center justify-center cursor-pointer group select-none"
        title={t('Klik untuk membuka aktivitas')}
      >
        <ActivityMonitorGraphic />
        <p className="mt-3 text-xs font-semibold text-muted-foreground text-center group-hover:text-foreground transition-colors">
          {activeAppId === 'watch-together' || activeAppId === 'youtube'
            ? t('Return to Watch Together to add videos!')
            : t('Return to {{title}} to play!', { title: currentActiveApp.title })}
        </p>
      </div>

      {/* Footer: Current User Avatar on left, Leave button on right */}
      <div className="h-12 px-3.5 pb-2 flex items-center justify-between select-none">
        <div className="flex items-center gap-2 min-w-0">
          <CommunityAvatar
            name={currentUserName}
            imageUrl={currentUser?.imageUrl}
            email={currentUser?.email}
            size={28}
            className="w-7 h-7 rounded-full shrink-0 ring-1 ring-border"
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onEndCall}
          className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors cursor-pointer"
          title={t('Tinggalkan Aktivitas')}
        >
          <LogOut className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
