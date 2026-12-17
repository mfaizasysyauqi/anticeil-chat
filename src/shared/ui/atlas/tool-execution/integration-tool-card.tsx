import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';

interface IntegrationToolCardProps {
  icon: ReactNode;
  title: string;
  detail?: string;
  executedLabel: string;
  executeLabel: string;
  isExecuted: boolean;
  isCancelled: boolean;
  onExecute: () => void;
  onCancel: () => void;
  message?: string;
  children?: ReactNode;
}

export function IntegrationToolCard({
  icon,
  title,
  detail,
  executedLabel,
  executeLabel,
  isExecuted,
  isCancelled,
  onExecute,
  onCancel,
  message,
  children,
}: IntegrationToolCardProps) {
  const { t } = useTranslation();

  return (
    <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {icon}
          <div className="min-w-0">
            <span className="text-xs font-bold text-foreground block truncate">{title}</span>
            {detail && (
              <span className="block text-xss text-muted-foreground truncate">{detail}</span>
            )}
          </div>
        </div>
        {isExecuted && (
          <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
            <CheckCircle2 className="size-3.5" /> {executedLabel}
          </span>
        )}
      </div>

      {children}

      {message && (
        <pre className="p-2 rounded bg-background border border-border/40 text-2xs font-mono text-foreground/90 whitespace-pre-wrap max-h-40 overflow-y-auto">
          {message}
        </pre>
      )}

      {!isExecuted && !isCancelled && (
        <div className="flex items-center gap-2 pt-1 border-t border-border/40">
          <Button
            size="sm"
            onClick={onExecute}
            className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1 cursor-pointer"
          >
            {executeLabel}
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
