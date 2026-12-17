import { CheckCircle2, Play } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { AiToolCall, LaunchAppArgs } from '@/shared/contracts/atlas-agent/index';

interface LaunchAppToolCardProps {
  toolCall: AiToolCall;
  isExecuted: boolean;
  isCancelled: boolean;
  onExecute: () => void;
  onCancel: () => void;
}

export function LaunchAppToolCard({
  toolCall,
  isExecuted,
  isCancelled,
  onExecute,
  onCancel,
}: LaunchAppToolCardProps) {
  const { t } = useTranslation();
  const args = toolCall.parsedArgs as LaunchAppArgs;
  const isCatalog = args.appId === 'antapps-view' || args.appId === 'apps';

  return (
    <div className="p-3 rounded-xl bg-card border border-primary/30 flex flex-col gap-2.5 shadow-sm text-left">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="size-7 rounded-lg bg-primary/20 text-primary flex items-center justify-center shrink-0">
            <Play className="size-3.5 fill-current" />
          </div>
          <div>
            <span className="text-xs font-bold text-foreground">
              {isCatalog
                ? t('Buka: Aplikasi')
                : t('Luncurkan Aplikasi: {{appName}}', { appName: args.appName || args.appId })}
            </span>
            <span className="block text-xss text-muted-foreground">
              {isCatalog
                ? t('Katalog & eksplorasi aplikasi resmi Anticeil')
                : t('Mode: Standalone Workspace (Layar Penuh Mandiri)')}
            </span>
          </div>
        </div>

        {isExecuted && (
          <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
            <CheckCircle2 className="size-3.5" /> {t('Diluncurkan')}
          </span>
        )}
      </div>

      {!isExecuted && !isCancelled && (
        <div className="flex items-center gap-2 pt-1 border-t border-border/40">
          <Button
            size="sm"
            onClick={onExecute}
            className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1.5 cursor-pointer shadow-xs"
          >
            <Play className="size-3 fill-current" /> {t('Buka Aplikasi Sekarang')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onCancel}
            className="text-xs h-7 text-muted-foreground hover:text-foreground"
          >
            {t('Batalkan')}
          </Button>
        </div>
      )}
    </div>
  );
}
