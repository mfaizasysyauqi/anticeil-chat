import {
  SettingsCard,
  SettingsButton,
} from '@/shared/ui/settings-ui';
import { GroupDmAvatar } from '@/features/colonies/components/colony-icon';;

interface GroupDmAvatarPickerProps {
  name: string;
  groupAvatar: string;
  setGroupAvatar: (avatar: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function GroupDmAvatarPicker({
  name,
  groupAvatar,
  setGroupAvatar,
  t,
}: GroupDmAvatarPickerProps) {
  return (
    <SettingsCard padding="md" className="flex items-center gap-4">
      <GroupDmAvatar name={name} imageUrl={groupAvatar} size={64} />
      <div className="space-y-2 flex-1 min-w-0">
        <div className="text-2xs font-bold text-muted-foreground uppercase tracking-wider">
          {t('Avatar Group DM')}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <label className="inline-flex items-center px-3 py-1.5 rounded-lg border border-primary/70 text-primary hover:border-primary hover:bg-primary/5 bg-transparent text-xs font-semibold cursor-pointer transition-colors">
            <span>{t('Ganti Foto')}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                if (file.size > 5 * 1024 * 1024) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    setGroupAvatar(reader.result);
                  }
                };
                reader.readAsDataURL(file);
              }}
            />
          </label>
          {groupAvatar && (
            <SettingsButton
              variant="destructive"
              size="sm"
              onClick={() => setGroupAvatar('')}
            >
              {t('Hapus Foto')}
            </SettingsButton>
          )}
        </div>
      </div>
    </SettingsCard>
  );
}
