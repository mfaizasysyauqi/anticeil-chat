import { CheckCircle2, ChevronRight, Info, UserCheck, X } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { AccountStandingResponse } from '@/features/user-settings/data/datasources/security-api';

export interface AccountStatusSectionProps {
  isAgeNoticeDismissed: boolean;
  onDismissAgeNotice: () => void;
  effectiveIdentity: Record<string, any>;
  standing: AccountStandingResponse | null;
  onOpenStanding: () => void;
}

export function AccountStatusSection({
  isAgeNoticeDismissed,
  onDismissAgeNotice,
  effectiveIdentity,
  standing,
  onOpenStanding,
}: AccountStatusSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="account-status" className="space-y-3 scroll-mt-4">
      <h3 className="text-sm font-bold text-foreground">
        {t('Account Status')}
      </h3>

      {/* Age Group Alert Banner */}
      {!isAgeNoticeDismissed && (
        <div className="p-3.5 rounded-xl bg-info/10 border border-info/20 text-info-text flex items-start gap-3 relative shadow-xs">
          <Info className="w-4 h-4 mt-0.5 shrink-0 text-info-text" />
          <div className="text-xs leading-relaxed flex-1">
            <span>
              {t(
                "Age groups determine if you can access content and settings meant for adults. You're in the adult age group (18+), so nothing changes for you.",
              )}
            </span>
            <a
              href="https://anticeil.com"
              target="_blank"
              rel="noreferrer"
              className="underline ml-1 font-semibold hover:text-info-text"
            >
              {t('Learn more on our blog')}
            </a>
          </div>
          <button
            type="button"
            onClick={onDismissAgeNotice}
            className="text-info-text/70 hover:text-info-text p-0.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
        {/* Age Group */}
        <div className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UserCheck className="w-4 h-4 text-muted-foreground" />
            <div>
              <div className="text-xs font-semibold text-foreground">
                {t('Age Group')}
              </div>
              <div className="text-2xs text-muted-foreground">
                {effectiveIdentity?.ageGroup === 'teen'
                  ? t('Akun Anda berada di kategori remaja (<18) dengan perlindungan keamanan Family Center.')
                  : t(
                      "You're in the adult age group (18+) and have access to age-restricted content, spaces, and settings.",
                    )}
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-foreground px-2.5 py-1 bg-muted rounded-md shrink-0">
            {effectiveIdentity?.ageGroup === 'teen' ? t('Teen (<18)') : t('Adult')}
          </span>
        </div>

        {/* Account Standing link -> opens Standing View */}
        <div
          onClick={onOpenStanding}
          className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <CheckCircle2
              className={cn(
                'w-4 h-4',
                !standing || standing.level === 'all_good'
                  ? 'text-success-text'
                  : standing.level === 'limited'
                  ? 'text-warning-text'
                  : 'text-destructive-text',
              )}
            />
            <div>
              <div className="text-xs font-semibold text-foreground">
                {t('Account Standing')}
              </div>
              <div className="text-2xs text-muted-foreground">
                {t(
                  "Thank you for upholding Anticeil's Terms of Service and Community Guidelines. If you have a violation, it will appear here.",
                )}
              </div>
            </div>
          </div>
          <div
            className={cn(
              'flex items-center gap-1 text-xs font-semibold shrink-0',
              !standing || standing.level === 'all_good'
                ? 'text-success-text group-hover:text-success-text'
                : standing.level === 'limited'
                ? 'text-warning-text group-hover:text-warning-text'
                : 'text-destructive-text group-hover:text-destructive-text',
            )}
          >
            <span>
              {standing?.level === 'suspended'
                ? t('Suspended')
                : standing?.level === 'at_risk'
                ? t('At Risk')
                : standing?.level === 'very_limited'
                ? t('Very Limited')
                : standing?.level === 'limited'
                ? t('Limited')
                : t('All good')}
            </span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  );
}
