import { Check, Plus, Terminal, Copy, Shield } from 'lucide-react';
import {
  Dialog,
  DialogContent,
} from '@/shared/ui/dialog';
import {
  SettingsBadge,
  SettingsButton,
  SettingsFormLabel,
} from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import type { DirectoryAppItem } from '@/features/colony-settings/presentation/components/tabs/directory-apps-data';

interface AppDirectoryDetailDialogProps {
  selectedApp: DirectoryAppItem | null;
  isInstalled: boolean;
  isInstalling: boolean;
  onInstall: (app: DirectoryAppItem) => void;
  onClose: () => void;
  onCopyCommand: (command: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AppDirectoryDetailDialog({
  selectedApp,
  isInstalled,
  isInstalling,
  onInstall,
  onClose,
  onCopyCommand,
  t,
}: AppDirectoryDetailDialogProps) {
  return (
    <Dialog open={!!selectedApp} onOpenChange={(open) => !open && onClose()}>
      {selectedApp && (
        <DialogContent size="md" className="p-0 overflow-hidden bg-background border-border text-foreground">
          {/* Modal Banner */}
          <div className="relative h-40 w-full overflow-hidden border-b border-border/60">
            {selectedApp.bannerImage ? (
              <img
                src={selectedApp.bannerImage}
                alt={selectedApp.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className={cn('w-full h-full bg-gradient-to-br', selectedApp.bannerGradient)} />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
          </div>

          {/* Modal Header & Content */}
          <div className="p-6 pt-0 space-y-5 -mt-8 relative z-10">
            <div className="flex items-end justify-between gap-4">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    'w-16 h-16 rounded-2xl flex items-center justify-center text-3xl border border-border ring-4 ring-background',
                    selectedApp.iconBg
                  )}
                >
                  {selectedApp.iconText}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-lg font-bold text-foreground">
                      {selectedApp.name}
                    </h3>
                    {selectedApp.verified && (
                      <span title={t('Verified App')} className="text-primary text-sm font-bold">
                        ✓
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {selectedApp.author} • {t(selectedApp.category)}
                  </span>
                </div>
              </div>

              {/* Add to Server button */}
              <SettingsButton
                variant={isInstalled ? 'success' : 'primary'}
                size="default"
                onClick={() => onInstall(selectedApp)}
                disabled={isInstalling || isInstalled}
                className="px-4 shrink-0"
              >
                {isInstalled ? (
                  <span className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    {t('Added to Colony')}
                  </span>
                ) : isInstalling ? (
                  t('Adding...')
                ) : (
                  <span className="flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5" />
                    {t('Add to Colony')}
                  </span>
                )}
              </SettingsButton>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <p className="text-xs text-foreground/90 leading-relaxed">
                {t(selectedApp.longDescription)}
              </p>
            </div>

            {/* Slash Commands */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
                <div className="flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5" />
                  <span>{t('Slash Commands')}</span>
                </div>
                <span className="text-xss text-muted-foreground">
                  {t('Klik perintah untuk menyalin')}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {selectedApp.commands.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => onCopyCommand(cmd)}
                    className="px-2.5 py-1 rounded-md bg-transparent border border-border hover:border-primary/60 text-2xs text-primary font-mono transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <span>{cmd}</span>
                    <Copy className="w-3 h-3 text-muted-foreground/60" />
                  </button>
                ))}
              </div>
            </div>

            {/* Permissions */}
            <div className="space-y-2 pt-1 border-t border-border">
              <SettingsFormLabel className="gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                <span>{t('Permissions Requested')}</span>
              </SettingsFormLabel>
              <div className="flex flex-wrap gap-1.5">
                {selectedApp.permissions.map((perm) => (
                  <SettingsBadge key={perm} tone="default" className="rounded-md">
                    {perm}
                  </SettingsBadge>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
