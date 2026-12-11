import { ChevronRight, Users } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import type { FamilyConnection } from '@/features/user-settings/data/datasources/security-api';

export interface AccountFamilySectionProps {
  familyConnections: FamilyConnection[];
  onNavigateSection?: (section: string) => void;
}

export function AccountFamilySection({
  familyConnections,
  onNavigateSection,
}: AccountFamilySectionProps) {
  const { t } = useTranslation();

  return (
    <div id="account-family" className="space-y-3 scroll-mt-4">
      <h3 className="text-sm font-bold text-foreground">
        {t('Family Center')}
      </h3>

      <div
        onClick={() => onNavigateSection?.('account-family')}
        className="rounded-xl border border-border bg-card p-4 flex items-center justify-between hover:bg-muted/30 transition-colors cursor-pointer group shadow-xs"
      >
        <div className="flex items-center gap-3">
          <Users className="w-4 h-4 text-primary" />
          <div>
            <div className="text-xs font-semibold text-foreground flex items-center gap-2">
              <span>{t('Set up Family Center')}</span>
              {familyConnections.length > 0 && (
                <span className="px-1.5 py-0.5 text-xss bg-success/20 text-success-text font-semibold rounded-full">
                  {familyConnections.length} {t('Terhubung')}
                </span>
              )}
            </div>
            <div className="text-2xs text-muted-foreground leading-relaxed max-w-lg">
              {t(
                "Stay informed about your teen's experience on Anticeil. See their activity, manage key safety settings, and start better conversations together.",
              )}
            </div>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
      </div>
    </div>
  );
}
