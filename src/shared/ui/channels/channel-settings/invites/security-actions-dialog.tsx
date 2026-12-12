import {
  SettingsButton,
  SettingsField,
  SettingsSelectTrigger,
  SettingsSelectContent,
  SettingsCard,
} from '@/shared/ui/settings-ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/ui/dialog';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';

interface SecurityActionsDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  pauseDuration: string;
  setPauseDuration: (value: string) => void;
  securityPauseInvites: boolean;
  setSecurityPauseInvites: (value: boolean) => void;
  securityPauseDMs: boolean;
  setSecurityPauseDMs: (value: boolean) => void;
  onSave: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SecurityActionsDialog({
  isOpen,
  onOpenChange,
  pauseDuration,
  setPauseDuration,
  securityPauseInvites,
  setSecurityPauseInvites,
  securityPauseDMs,
  setSecurityPauseDMs,
  onSave,
  t,
}: SecurityActionsDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="bg-background text-foreground border border-border p-5 rounded-2xl">
        <DialogHeader className="space-y-1">
          <DialogTitle className="text-base font-bold text-foreground">
            {t('Security Actions')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3.5 py-2">
          <SettingsField label={t('Duration')}>
            <Select value={pauseDuration} onValueChange={setPauseDuration}>
              <SettingsSelectTrigger className="w-full h-9">
                <SelectValue />
              </SettingsSelectTrigger>
              <SettingsSelectContent>
                <SelectItem value="1 hour">{t('1 jam')}</SelectItem>
                <SelectItem value="2 hours">{t('2 jam')}</SelectItem>
                <SelectItem value="4 hours">{t('4 jam')}</SelectItem>
                <SelectItem value="6 hours">{t('6 jam')}</SelectItem>
                <SelectItem value="12 hours">{t('12 jam')}</SelectItem>
                <SelectItem value="24 hours">{t('24 jam')}</SelectItem>
              </SettingsSelectContent>
            </Select>
          </SettingsField>

          <SettingsCard padding="sm" className="flex items-start justify-between gap-3">
            <div className="space-y-1 flex-1">
              <div className="text-xs font-bold text-foreground">{t('Pause Invites')}</div>
              <p className="text-2xs text-muted-foreground leading-relaxed">
                {t('Temporarily stop new members from joining this colony via invite or vanity links.')}
              </p>
            </div>
            <Switch
              checked={securityPauseInvites}
              onCheckedChange={setSecurityPauseInvites}
              className="shrink-0 cursor-pointer"
            />
          </SettingsCard>

          <SettingsCard padding="sm" className="flex items-start justify-between gap-3">
            <div className="space-y-1 flex-1">
              <div className="text-xs font-bold text-foreground">{t('Pause DMs')}</div>
              <p className="text-2xs text-muted-foreground leading-relaxed">
                {t('Temporarily stop new direct messages from being sent between members in your colony. Friends can still DM each other, moderators can still DM members, and your Apps can still DM members.')}
              </p>
            </div>
            <Switch
              checked={securityPauseDMs}
              onCheckedChange={setSecurityPauseDMs}
              className="shrink-0 cursor-pointer"
            />
          </SettingsCard>
        </div>

        <DialogFooter className="flex items-center justify-end gap-2 pt-2">
          <SettingsButton
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            {t('Cancel')}
          </SettingsButton>
          <SettingsButton
            variant="primary"
            onClick={onSave}
          >
            {t('Save')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
