import { Mic, Video, Sliders } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';

export interface VoiceVideoSettingsSidebarProps {
  activeTab: 'voice' | 'camera' | 'advanced';
  scrollToSection: (tab: 'voice' | 'camera' | 'advanced') => void;
}

export function VoiceVideoSettingsSidebar({
  activeTab,
  scrollToSection,
}: VoiceVideoSettingsSidebarProps) {
  const { t } = useTranslation();

  return (
    <div className={cn('w-full md:w-56 bg-muted/40 border-b md:border-b-0 md:border-r border-border flex flex-col justify-between shrink-0', LAYOUT_DIALOG_SPACING.SIDEBAR_PADDING)}>
      <div className="space-y-4">
        <div className="text-2xs font-bold text-muted-foreground uppercase tracking-wider px-2">
          {t('Voice & Video')}
        </div>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => scrollToSection('voice')}
            className={cn(
              "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-left",
              activeTab === 'voice' ? "bg-accent text-foreground font-bold shadow-xs" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Mic className="w-4 h-4 text-primary" />
            <span>{t('Voice')}</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('camera')}
            className={cn(
              "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-left",
              activeTab === 'camera' ? "bg-accent text-foreground font-bold shadow-xs" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Video className="w-4 h-4 text-primary" />
            <span>{t('Camera')}</span>
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('advanced')}
            className={cn(
              "w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-left",
              activeTab === 'advanced' ? "bg-accent text-foreground font-bold shadow-xs" : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <Sliders className="w-4 h-4 text-primary" />
            <span>{t('Advanced')}</span>
          </button>
        </div>
      </div>

      <div className="pt-4 border-t border-border">
        <span className="text-xss text-muted-foreground/70 leading-tight">
          {t('WebRTC Audio/Video Engine • Anticeil Native')}
        </span>
      </div>
    </div>
  );
}
