import { useState } from 'react';
import { Mic } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { useVoiceSettings } from '@/features/voice/presentation/hooks/use-voice-settings';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';
import { VoiceVideoSettingsSidebar } from '@/features/voice/presentation/components/voice-video-settings-sidebar';
import { VoiceVideoSettingsVoiceSection } from '@/features/voice/presentation/components/voice-video-settings-voice-section';
import { VoiceVideoSettingsAdvancedSection } from '@/features/voice/presentation/components/voice-video-settings-advanced-section';

export interface VoiceVideoSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VoiceVideoSettingsModal({
  open,
  onOpenChange,
}: VoiceVideoSettingsModalProps) {
  const { t } = useTranslation();
  const {
    settings,
    updateSetting,
    audioInputDevices,
    audioOutputDevices,
    videoInputDevices,
    isMicTesting,
    micVolumeLevel,
    startMicTest,
    stopMicTest,
  } = useVoiceSettings();

  const [activeTab, setActiveTab] = useState<'voice' | 'camera' | 'advanced'>('voice');

  const scrollToSection = (tab: 'voice' | 'camera' | 'advanced') => {
    setActiveTab(tab);
    document.getElementById(`quick-vv-${tab}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="two-pane" showCloseButton={false} className={cn('overflow-hidden text-foreground flex flex-col md:flex-row', LAYOUT_DIALOG_SPACING.TWO_PANE_CONTAINER)}>
        {/* Left Navigation Sidebar */}
        <VoiceVideoSettingsSidebar activeTab={activeTab} scrollToSection={scrollToSection} />

        {/* Right Settings Content */}
        <div className={cn('flex-1 overflow-y-auto h-full max-md:scrollbar-none custom-scrollbar space-y-6', LAYOUT_DIALOG_SPACING.PANE_HORIZONTAL, LAYOUT_DIALOG_SPACING.PANE_VERTICAL)}>
          <DialogHeader id="quick-vv-voice" className="p-0 text-left border-b border-border pb-3">
            <DialogTitle className="text-lg font-bold text-foreground flex items-center gap-2">
              <Mic className="w-5 h-5 text-primary" />
              <span>{t('Voice Settings')}</span>
            </DialogTitle>
          </DialogHeader>

          <VoiceVideoSettingsVoiceSection
            settings={settings}
            updateSetting={updateSetting}
            audioInputDevices={audioInputDevices}
            audioOutputDevices={audioOutputDevices}
            isMicTesting={isMicTesting}
            micVolumeLevel={micVolumeLevel}
            startMicTest={startMicTest}
            stopMicTest={stopMicTest}
          />

          <VoiceVideoSettingsAdvancedSection
            settings={settings}
            updateSetting={updateSetting}
            videoInputDevices={videoInputDevices}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
