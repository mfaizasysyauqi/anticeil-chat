import { useState, useEffect } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { isVoiceE2eeEnabled, setVoiceE2eeEnabled } from '@/shared/crypto/e2ee';
import { toast } from 'sonner';
import {
  userSettingsApi,
  PrivacySettings,
  DEFAULT_USER_SETTINGS,
} from '@/features/user-settings/data/datasources/user-settings-api';
import { profileApi } from '@/features/profile/data/datasources/profile-api';
import { PrivacyDataSection } from '@/features/user-settings/presentation/components/tabs/privacy-tab-data-section';
import { PrivacyProfileSection } from '@/features/user-settings/presentation/components/tabs/privacy-tab-profile-section';
import { PrivacyE2eeSection } from '@/features/user-settings/presentation/components/tabs/privacy-tab-e2ee-section';

export interface PrivacyTabProps {
  activeSection?: string;
  onNavigateSection?: (section: string) => void;
}

export function PrivacyTab({ onNavigateSection }: PrivacyTabProps) {
  const { t } = useTranslation();
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(() => ({
    ...DEFAULT_USER_SETTINGS.privacy,
    ...(userSettingsApi.getCachedSettings()?.privacy || {}),
  }));
  const [voiceE2eeActive, setVoiceE2eeActive] = useState(() => isVoiceE2eeEnabled());
  const [isExportingData, setIsExportingData] = useState(false);

  useEffect(() => {
    let mounted = true;
    const syncFromSettings = (settings: any) => {
      if (!mounted || !settings?.privacy) return;
      const mergedPrivacy = { ...DEFAULT_USER_SETTINGS.privacy, ...settings.privacy };
      setPrivacySettings(mergedPrivacy);
      const e2ee = mergedPrivacy.voiceE2eeEnabled !== undefined
        ? mergedPrivacy.voiceE2eeEnabled
        : isVoiceE2eeEnabled();
      setVoiceE2eeActive(e2ee);
      setVoiceE2eeEnabled(e2ee);
    };

    userSettingsApi.getSettings().then(syncFromSettings).catch(() => {});

    const onUpdated = (e: any) => {
      if (e?.detail?.privacy) {
        syncFromSettings(e.detail);
      } else {
        syncFromSettings(userSettingsApi.getCachedSettings());
      }
    };
    window.addEventListener('anticeil_user_settings_updated', onUpdated as EventListener);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_user_settings_updated', onUpdated as EventListener);
    };
  }, []);

  const handleExportData = async () => {
    setIsExportingData(true);
    try {
      const { blob, filename } = await userSettingsApi.exportAccountData();
      const objectUrl = URL.createObjectURL(blob);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = objectUrl;
      downloadAnchor.download = filename;
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

      toast.success(t('Data pribadi akun Anda berhasil diekspor dan diunduh!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengekspor data akun'));
    } finally {
      setIsExportingData(false);
    }
  };

  const updatePrivacy = (partial: Partial<PrivacySettings>, syncWidgets?: Record<string, boolean>) => {
    const next = { ...privacySettings, ...partial };
    setPrivacySettings(next);
    void userSettingsApi.updateSettings({ privacy: partial as PrivacySettings });
    if (syncWidgets) {
      void profileApi.updateProfile({ widgets: syncWidgets }).catch(() => {});
    }
    toast.success(t('Pengaturan privasi disimpan!'));
  };

  const handleToggleE2ee = (checked: boolean) => {
    setVoiceE2eeActive(checked);
    setVoiceE2eeEnabled(checked);
    setPrivacySettings((prev) => ({ ...prev, voiceE2eeEnabled: checked }));
    void userSettingsApi.updateSettings({
      privacy: { voiceE2eeEnabled: checked } as PrivacySettings,
    });
    if (checked) {
      toast.success(t('Voice & Video E2EE Diaktifkan'), {
        description: t('Panggilan suara, video, dan screen share kini terlindungi dengan protokol DAVE E2EE.'),
      });
    } else {
      toast.info(t('Voice & Video E2EE Dinonaktifkan'));
    }
  };

  return (
    <div className="space-y-10">
      <PrivacyDataSection
        privacySettings={privacySettings}
        isExportingData={isExportingData}
        onExportData={handleExportData}
        onUpdatePrivacy={updatePrivacy}
      />

      <div className="border-t border-border/50" />

      <PrivacyProfileSection
        privacySettings={privacySettings}
        onUpdatePrivacy={updatePrivacy}
        onNavigateSection={onNavigateSection}
      />

      <div className="border-t border-border/50" />

      <PrivacyE2eeSection
        voiceE2eeActive={voiceE2eeActive}
        onToggleE2ee={handleToggleE2ee}
      />
    </div>
  );
}
