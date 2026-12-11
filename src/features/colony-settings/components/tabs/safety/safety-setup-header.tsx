import { Pause, Play } from 'lucide-react';
import {
  SettingsBadge,
  SettingsButton,
  SettingsPageHeader,
} from '@/shared/ui/settings-ui';

interface SafetySetupHeaderProps {
  invitesPaused: boolean;
  isTogglingPause: boolean;
  onToggleEmergencyPause: () => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SafetySetupHeader({
  invitesPaused,
  isTogglingPause,
  onToggleEmergencyPause,
  t,
}: SafetySetupHeaderProps) {
  return (
    <SettingsPageHeader
      title={t('Safety Setup & AutoMod')}
      badge={
        <SettingsBadge tone={invitesPaused ? 'warning' : 'primary'} className="uppercase tracking-wider">
          {invitesPaused ? t('Invites Paused') : t('Active Guard')}
        </SettingsBadge>
      }
      description={t('Konfigurasikan perlindungan anti-raid, filter DM & spam, aturan sensor otomatis AutoMod, serta izin keamanan.')}
      actions={
        <SettingsButton
          variant={invitesPaused ? 'outline' : 'destructive'}
          disabled={isTogglingPause}
          onClick={onToggleEmergencyPause}
          className="shrink-0"
        >
          {invitesPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          <span>{invitesPaused ? t('Aktifkan Undangan') : t('Jeda Undangan (Darurat)')}</span>
        </SettingsButton>
      }
    />
  );
}
