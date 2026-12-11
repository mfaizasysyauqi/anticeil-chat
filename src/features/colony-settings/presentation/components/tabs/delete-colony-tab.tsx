import { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsCard,
  SettingsBanner,
  SettingsField,
  SettingsInput,
  SettingsButton,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

interface DeleteColonyTabProps {
  activeColony: Colony;
  onDeleteHub: (hub: Colony) => void;
  onClose: () => void;
  onNavigateSection?: (section: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function DeleteColonyTab({
  activeColony,
  onDeleteHub,
  onClose,
  onNavigateSection,
  t,
}: DeleteColonyTabProps) {
  const [confirmName, setConfirmName] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const isConfirmed = confirmName.trim() === activeColony.name.trim();

  const handleDelete = async () => {
    if (!isConfirmed) return;
    setIsDeleting(true);
    try {
      onClose();
      onDeleteHub(activeColony);
      toast.success(t('Server "{{colony}}" berhasil dihapus.', { colony: activeColony.name }));
    } catch {
      toast.error(t('Gagal menghapus colony'));
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 w-full text-foreground">
      <SettingsPageHeader
        title={
          <span className="text-destructive">
            {t("Delete '{{name}}'", { name: activeColony.name })}
          </span>
        }
      />

      <SettingsCard tone="destructive" padding="lg" className="space-y-5">
        <SettingsBanner tone="warning" icon={<AlertTriangle className="w-4 h-4" />}>
          {t(
            'Are you sure you want to delete {{name}}? This action cannot be undone.',
            { name: activeColony.name }
          )}
        </SettingsBanner>

        <SettingsField
          label={t('Enter Colony Name')}
          hint={
            <>
              {t('Ketik')} <span className="font-bold text-foreground font-mono">"{activeColony.name}"</span> {t('untuk mengonfirmasi penghapusan.')}
            </>
          }
        >
          <SettingsInput
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            placeholder={activeColony.name}
          />
        </SettingsField>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-border/60">
          <SettingsButton
            variant="ghost"
            onClick={() => (onNavigateSection ? onNavigateSection('profile') : onClose())}
          >
            {t('Cancel')}
          </SettingsButton>

          <SettingsButton
            variant="destructive"
            onClick={handleDelete}
            disabled={!isConfirmed || isDeleting}
          >
            <Trash2 className="w-3.5 h-3.5" />
            {isDeleting ? t('Deleting...') : t('Delete Colony')}
          </SettingsButton>
        </div>
      </SettingsCard>
    </div>
  );
}
