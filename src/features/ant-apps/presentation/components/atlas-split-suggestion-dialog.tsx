import { Columns2, Monitor, Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { AppLogo } from '@/shared/ui/app-logo';
import { resolveValidAppIcon } from '@/shared/utils/app-icons';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';

export interface AtlasSplitSuggestionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  copilotApp: VoiceAppDefinition | null;
  appsToReplace: VoiceAppDefinition[];
  onAccept: () => void;
  onDecline: () => void;
}

export function AtlasSplitSuggestionDialog({
  open,
  onOpenChange,
  copilotApp,
  appsToReplace,
  onAccept,
  onDecline,
}: AtlasSplitSuggestionDialogProps) {
  const { t } = useTranslation();
  const CopilotIcon = copilotApp ? resolveValidAppIcon(copilotApp) : Columns2;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Columns2 className="size-5 text-primary shrink-0" />
            {t('Buka Atlas Copilot dengan layar terbelah?')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'Atlas Copilot bisa berjalan bersamaan dengan Share Screen supaya Anda tetap melihat presentasi atau layar kerja sambil dibantu Atlas.',
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-3 rounded-xl border border-border bg-muted/30 p-3">
          <div className="flex items-center gap-2 min-w-0">
            <AppLogo
              icon={CopilotIcon}
              logoUrl={copilotApp?.logoUrl}
              title={copilotApp?.title || 'Atlas Copilot'}
              iconColor={copilotApp?.iconColor}
              className="size-9 rounded-xl"
              paddingClassName={copilotApp?.logoUrl ? 'p-0' : 'p-1.5'}
            />
            <span className="text-xs font-semibold text-foreground truncate">
              {copilotApp?.title || 'Atlas Copilot'}
            </span>
          </div>
          <Plus className="size-4 text-muted-foreground shrink-0" />
          <div className="flex items-center gap-2 min-w-0">
            <AppLogo
              icon={Monitor}
              title="Share Screen"
              iconColor="text-primary"
              className="size-9 rounded-xl"
              paddingClassName="p-1.5"
            />
            <span className="text-xs font-semibold text-foreground truncate">Share Screen</span>
          </div>
        </div>

        {appsToReplace.length > 0 && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs">
            <p className="font-semibold text-foreground">
              {t('Jika Anda setuju, panel aplikasi berikut akan ditutup:')}
            </p>
            <p className="mt-1 text-muted-foreground">
              {appsToReplace.map((app) => app.title).join(', ')}
            </p>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onDecline}>
            {t('Tidak, tetap 1 panel')}
          </Button>
          <Button type="button" onClick={onAccept}>
            {t('Ya, buka layar terbelah')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
