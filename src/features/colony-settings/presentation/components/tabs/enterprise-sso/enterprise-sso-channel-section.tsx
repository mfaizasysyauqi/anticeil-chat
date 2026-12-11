import { Lock } from 'lucide-react';
import {
  SettingsButton,
  SettingsFormDropdown,
  SettingsToggleCard,
} from '@/shared/ui/settings-ui';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

interface EnterpriseSsoChannelSectionProps {
  defaultChannelId: string;
  setDefaultChannelId: (value: string) => void;
  textChannels: ColonyChannel[];
  ssoEnforced: boolean;
  setSsoEnforced: (value: boolean) => void;
  isSaving: boolean;
  onSave: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function EnterpriseSsoChannelSection({
  defaultChannelId,
  setDefaultChannelId,
  textChannels,
  ssoEnforced,
  setSsoEnforced,
  isSaving,
  onSave,
  t,
}: EnterpriseSsoChannelSectionProps) {
  return (
    <>
      {/* Default Landing Channel */}
      <SettingsFormDropdown
        label={t('Saluran Onboarding Karyawan Pertama Kali')}
        description={t('Karyawan yang baru pertama kali login akan langsung diarahkan ke saluran ini.')}
        value={defaultChannelId}
        onChange={(val) => setDefaultChannelId(val)}
        options={textChannels.map((c) => ({
          value: c.id,
          label: `#${c.name}`,
        }))}
      />

      {/* Enforce SSO Switch */}
      <SettingsToggleCard
        icon={<Lock className="h-4 w-4 text-warning" />}
        title={t('Wajibkan Autentikasi SSO (Enforce SSO)')}
        description={t(
          'Tolak akses bagi siapapun yang masuk tanpa email perusahaan yang terverifikasi. Link undangan publik akan dinonaktifkan.'
        )}
        checked={ssoEnforced}
        onCheckedChange={setSsoEnforced}
      />

      {/* Save button - Mobile full width, Desktop right aligned */}
      <div className="flex flex-col sm:flex-row items-center justify-end gap-2 pt-4 border-t border-border">
        <SettingsButton
          variant="primary"
          size="default"
          onClick={onSave}
          disabled={isSaving}
          className="w-full sm:w-auto px-6"
        >
          {isSaving ? t('Menyimpan...') : t('Simpan Perubahan Enterprise')}
        </SettingsButton>
      </div>
    </>
  );
}
