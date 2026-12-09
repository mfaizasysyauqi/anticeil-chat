import React, { useState, useEffect } from 'react';
import { ExternalLink } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { userSettingsApi } from '../../api/user-settings-api';

export interface DeveloperTabProps {}

export function DeveloperTab(_props: DeveloperTabProps) {
  const { t } = useTranslation();
  const [developerMode, setDeveloperMode] = useState<boolean>(false);

  useEffect(() => {
    userSettingsApi.getSettings().then((settings) => {
      if (settings?.developer) {
        setDeveloperMode(Boolean(settings.developer.developerMode));
      }
    });
  }, []);

  const handleToggleDeveloperMode = async (checked: boolean) => {
    setDeveloperMode(checked);
    try {
      await userSettingsApi.updateSettings({
        developer: {
          developerMode: checked,
        },
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('anticeil_developer_mode_changed', { detail: checked }),
        );
      }
      toast.success(
        checked ? t('Developer Mode diaktifkan') : t('Developer Mode dinonaktifkan'),
      );
    } catch {
      toast.error(t('Gagal menyimpan pengaturan developer'));
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Developer')}</h2>
      </div>

      {/* Developer Mode */}
      <div className="flex items-center justify-between gap-4 py-3 border-b border-border/40">
        <div className="space-y-0.5 pr-4">
          <div className="text-xs font-semibold text-foreground">{t('Developer Mode')}</div>
          <div className="text-[11px] text-muted-foreground leading-relaxed">
            {t('Aktifkan untuk menampilkan tab Aplikasi Saya (Developer Portal) dan fitur pengembang di')}{' '}
            <a
              href="https://anticeil.com/docs"
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline font-medium inline-flex items-center gap-0.5"
            >
              Anticeil API
              <ExternalLink className="w-3 h-3 ml-0.5 inline" />
            </a>
            .
          </div>
        </div>
        <Switch
          checked={developerMode}
          onCheckedChange={handleToggleDeveloperMode}
        />
      </div>
    </div>
  );
}
