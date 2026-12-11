import { Check, X, Slash } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { PermissionDefinition } from '@/features/channels/presentation/components/channel-settings/permissions/permission-definitions';

interface PermissionRowProps {
  perm: PermissionDefinition;
  state: 'allow' | 'deny' | 'inherit';
  onChange: (state: 'allow' | 'deny' | 'inherit') => void;
}

export function PermissionRow({ perm, state, onChange }: PermissionRowProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-between p-3.5 gap-4 hover:bg-foreground/[0.02] transition-colors">
      <div className="min-w-0 pr-2">
        <span className="text-xs font-bold text-foreground block">
          {t(perm.name)}
        </span>
        <p className="text-2xs text-muted-foreground leading-relaxed mt-0.5">
          {t(perm.description)}
        </p>
      </div>

      <div className="flex items-center bg-transparent p-0.5 rounded-lg border border-border shrink-0 gap-0.5">
        <button
          type="button"
          onClick={() => onChange('deny')}
          className={cn(
            'h-7 w-8 rounded-md border flex items-center justify-center transition-colors cursor-pointer',
            state === 'deny'
              ? 'border-destructive text-destructive bg-transparent font-bold'
              : 'border-transparent text-muted-foreground hover:text-destructive hover:border-destructive/40',
          )}
          title={t('Tolak')}
        >
          <X className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>

        <button
          type="button"
          onClick={() => onChange('inherit')}
          className={cn(
            'h-7 w-8 rounded-md border flex items-center justify-center transition-colors cursor-pointer',
            state === 'inherit'
              ? 'border-foreground/60 text-foreground bg-transparent font-bold'
              : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border/70',
          )}
          title={t('Netral')}
        >
          <Slash className="w-3 h-3 stroke-[2.5]" />
        </button>

        <button
          type="button"
          onClick={() => onChange('allow')}
          className={cn(
            'h-7 w-8 rounded-md border flex items-center justify-center transition-colors cursor-pointer',
            state === 'allow'
              ? 'border-success text-success bg-transparent font-bold'
              : 'border-transparent text-muted-foreground hover:text-success hover:border-success/40',
          )}
          title={t('Izinkan')}
        >
          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>
      </div>
    </div>
  );
}
