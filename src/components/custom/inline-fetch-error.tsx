import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/lib/utils';

export interface InlineFetchErrorProps {
  onRetry?: () => void;
  className?: string;
}

export function InlineFetchError({ onRetry, className }: InlineFetchErrorProps) {
  const { t } = useTranslation();
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 py-12 text-center', className)}>
      <div className="w-10 h-10 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center">
        <AlertTriangle className="w-5 h-5" />
      </div>
      <p className="text-sm text-muted-foreground">
        {t('Tidak dapat memuat data. Periksa koneksi Anda.')}
      </p>
      {onRetry && (
        <Button type="button" size="sm" variant="secondary" onClick={onRetry} className="gap-1.5 cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" />
          {t('Coba Lagi')}
        </Button>
      )}
    </div>
  );
}
