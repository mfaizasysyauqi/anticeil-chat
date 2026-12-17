import type { ReactNode } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';

interface MessageToolCardProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
  content: string;
  executedLabel: string;
  executeLabel: string;
  executeIcon: ReactNode;
  isExecuted: boolean;
  isCancelled: boolean;
  onExecute: () => void;
  onCancel: () => void;
}

export function MessageToolCard({
  icon,
  title,
  subtitle,
  content,
  executedLabel,
  executeLabel,
  executeIcon,
  isExecuted,
  isCancelled,
  onExecute,
  onCancel,
}: MessageToolCardProps) {
  const { t } = useTranslation();

  return (
    <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <span className="text-xs font-bold text-foreground">{title}</span>
            <span className="block text-xss text-muted-foreground">{subtitle}</span>
          </div>
        </div>

        {isExecuted && (
          <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
            <CheckCircle2 className="size-3.5" /> {executedLabel}
          </span>
        )}
      </div>

      <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90">
        "{content}"
      </div>

      {!isExecuted && !isCancelled && (
        <div className="flex items-center gap-2 pt-1 border-t border-border/40">
          <Button
            size="sm"
            onClick={onExecute}
            className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1 cursor-pointer"
          >
            {executeIcon} {executeLabel}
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
