import { ShieldAlert, MessageSquare, Bot, ShieldCheck } from 'lucide-react';
import {
  SettingsListCard,
  SettingsListRow,
  SettingsButton,
} from '@/shared/ui/settings-ui';

interface SafetySettingsListProps {
  raidCount: number;
  dmCount: number;
  autoModCount: number;
  permissionsCount: number;
  onEdit: (modal: 'raid' | 'dm' | 'automod' | 'permissions') => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SafetySettingsList({
  raidCount,
  dmCount,
  autoModCount,
  permissionsCount,
  onEdit,
  t,
}: SafetySettingsListProps) {
  return (
    <SettingsListCard>
      {/* 1. Raid Protection and CAPTCHA */}
      <SettingsListRow interactive>
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl border border-primary/50 bg-transparent flex items-center justify-center text-primary shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground">
              {t('Raid Protection and CAPTCHA')}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t('{{count}} of {{total}} enabled', { count: raidCount, total: 3 })}
            </p>
          </div>
        </div>

        <SettingsButton
          variant="outline"
          onClick={() => onEdit('raid')}
          className="shrink-0"
        >
          {t('Edit')}
        </SettingsButton>
      </SettingsListRow>

      {/* 2. DM and Spam Protection */}
      <SettingsListRow interactive>
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl border border-primary/50 bg-transparent flex items-center justify-center text-primary shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground">
              {t('DM and Spam Protection')}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t('{{count}} of {{total}} enabled', { count: dmCount, total: 5 })}
            </p>
          </div>
        </div>

        <SettingsButton
          variant="outline"
          onClick={() => onEdit('dm')}
          className="shrink-0"
        >
          {t('Edit')}
        </SettingsButton>
      </SettingsListRow>

      {/* 3. AutoMod */}
      <SettingsListRow interactive>
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl border border-primary/50 bg-transparent flex items-center justify-center text-primary shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground">
              {t('AutoMod Rules & Keyword Filter')}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t('{{count}} of {{total}} enabled', { count: autoModCount, total: 5 })}
            </p>
          </div>
        </div>

        <SettingsButton
          variant="outline"
          onClick={() => onEdit('automod')}
          className="shrink-0"
        >
          {t('Edit')}
        </SettingsButton>
      </SettingsListRow>

      {/* 4. Permissions */}
      <SettingsListRow interactive>
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl border border-success/50 bg-transparent flex items-center justify-center text-success shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground">
              {t('Permissions & Verification Gates')}
            </h3>
            <p className="text-xs text-muted-foreground">
              {t('{{count}} of {{total}} enabled', { count: permissionsCount, total: 3 })}
            </p>
          </div>
        </div>

        <SettingsButton
          variant="outline"
          onClick={() => onEdit('permissions')}
          className="shrink-0"
        >
          {t('Edit')}
        </SettingsButton>
      </SettingsListRow>
    </SettingsListCard>
  );
}
