import { useEffect, useState } from 'react';
import { ChevronLeft, Check, ShieldAlert, AlertTriangle, Ban, ShieldCheck } from 'lucide-react';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { securityApi, type AccountStandingResponse } from '@/features/user-settings/data/datasources/security-api';

export interface AccountStandingViewProps {
  currentUserName: string;
  currentUser: any;
  onBack: () => void;
}

const LEVEL_CONFIG: Record<
  AccountStandingResponse['level'],
  { label: string; textCls: string; bgCls: string; fgCls: string; ringCls: string; stepIndex: number; desc: string }
> = {
  all_good: {
    label: 'all good',
    textCls: 'text-success-text',
    bgCls: 'bg-success-solid',
    fgCls: 'text-success-foreground',
    ringCls: 'ring-success/30',
    stepIndex: 0,
    desc: "Thank you for upholding Anticeil's Terms of Service and Community Guidelines. If you have a violation, it will appear here.",
  },
  limited: {
    label: 'limited',
    textCls: 'text-warning-text',
    bgCls: 'bg-warning-solid',
    fgCls: 'text-warning-foreground',
    ringCls: 'ring-warning/30',
    stepIndex: 1,
    desc: 'Your account has 1 active colony restriction or moderation notice.',
  },
  very_limited: {
    label: 'very limited',
    textCls: 'text-accent-orange-text',
    bgCls: 'bg-accent-orange',
    fgCls: 'text-accent-orange-foreground',
    ringCls: 'ring-accent-orange/30',
    stepIndex: 2,
    desc: 'Your account has multiple active restrictions. Further violations may risk suspension.',
  },
  at_risk: {
    label: 'at risk',
    textCls: 'text-destructive-text',
    bgCls: 'bg-destructive-solid',
    fgCls: 'text-destructive-foreground',
    ringCls: 'ring-destructive/30',
    stepIndex: 3,
    desc: 'Your account is at risk due to repeated moderation incidents across colonies.',
  },
  suspended: {
    label: 'suspended',
    textCls: 'text-destructive-text',
    bgCls: 'bg-destructive-solid',
    fgCls: 'text-destructive-foreground',
    ringCls: 'ring-destructive/30',
    stepIndex: 4,
    desc: 'This account is currently suspended or disabled.',
  },
};

export function AccountStandingView({
  currentUserName,
  currentUser,
  onBack,
}: AccountStandingViewProps) {
  const { t, locale } = useTranslation();
  const [standing, setStanding] = useState<AccountStandingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    securityApi
      .getStanding()
      .then((res) => {
        if (mounted) setStanding(res);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const currentLevel = standing?.level || 'all_good';
  const cfg = LEVEL_CONFIG[currentLevel];
  const progressPct = (cfg.stepIndex / 4) * 100;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-semibold transition-colors cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>{t('Account / Account Standing')}</span>
      </button>

      <div className="flex flex-col items-center justify-center py-8 text-center space-y-4">
        <div className="relative">
          <CommunityAvatar
            name={currentUserName}
            email={currentUser?.email}
            imageUrl={currentUser?.imageUrl}
            size={84}
            showStatus={false}
            className="ring-4 ring-card rounded-full shadow-xl bg-card"
          />
          <div className={cn('absolute -bottom-1 -right-1 size-7 rounded-full border-2 border-background flex items-center justify-center shadow-md', cfg.bgCls)}>
            {currentLevel === 'all_good' ? (
              <Check className={cn('w-4 h-4 stroke-[3]', cfg.fgCls)} />
            ) : currentLevel === 'suspended' ? (
              <Ban className={cn('w-3.5 h-3.5', cfg.fgCls)} />
            ) : (
              <AlertTriangle className={cn('w-3.5 h-3.5', cfg.fgCls)} />
            )}
          </div>
        </div>

        <div>
          <h3 className="text-xl font-bold text-foreground">
            {t('Your account is')}{' '}
            <span className={cfg.textCls}>{t(cfg.label)}</span>
          </h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1.5 leading-relaxed">
            {isLoading ? t('Memeriksa status keamanan dan moderasi akun...') : t(cfg.desc)}
          </p>
        </div>

        {/* Status Stepper / Progress meter */}
        <div className="w-full max-w-lg pt-6 px-4">
          <div className="relative flex items-center justify-between">
            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-1 bg-muted rounded-full z-0" />
            <div
              className={cn('absolute left-0 top-1/2 -translate-y-1/2 h-1 rounded-full z-0 transition-all', cfg.bgCls)}
              style={{ width: `${progressPct}%` }}
            />

            {[
              { label: t('All good'), idx: 0, bg: 'bg-success-solid ring-success/30', fg: 'text-success-foreground' },
              { label: t('Limited'), idx: 1, bg: 'bg-warning-solid ring-warning/30', fg: 'text-warning-foreground' },
              { label: t('Very limited'), idx: 2, bg: 'bg-accent-orange ring-accent-orange/30', fg: 'text-accent-orange-foreground' },
              { label: t('At risk'), idx: 3, bg: 'bg-destructive-solid ring-destructive/30', fg: 'text-destructive-foreground' },
              { label: t('Suspended'), idx: 4, bg: 'bg-destructive-solid ring-destructive/30', fg: 'text-destructive-foreground' },
            ].map((step) => {
              const active = step.idx === cfg.stepIndex;
              return (
                <div key={step.idx} className="relative z-10 flex flex-col items-center group">
                  <div
                    className={cn(
                      'size-5 rounded-full border-2 border-background flex items-center justify-center transition-all',
                      active ? `${step.bg} ring-4` : 'bg-muted ring-muted/30',
                    )}
                  >
                    {active && <Check className={cn('w-2.5 h-2.5 stroke-[3]', step.fg)} />}
                  </div>
                  <span
                    className={cn(
                      'text-2xs mt-2 font-semibold select-none',
                      active ? 'text-foreground font-bold' : 'text-muted-foreground/60',
                    )}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Security & Moderation Summary */}
        {standing && (
          <div className="w-full max-w-lg pt-4 space-y-2 text-left">
            <div className="p-3.5 rounded-xl border border-border bg-card flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {standing.twoFactorEnabled ? (
                  <ShieldCheck className="w-4 h-4 text-success-text shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-warning-text shrink-0" />
                )}
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    {standing.twoFactorEnabled ? t('Autentikasi 2 Faktor Aktif') : t('Autentikasi 2 Faktor Belum Aktif')}
                  </div>
                  <div className="text-2xs text-muted-foreground">
                    {standing.activeBanCount === 0
                      ? t('Tidak ada pembatasan atau pelanggaran colony aktif.')
                      : t('{{count}} catatan pembatasan colony tercatat.', {
                          count: standing.activeBanCount,
                        })}
                  </div>
                </div>
              </div>
              <span className="text-xss font-mono text-muted-foreground">
                {standing.accountStatus.toUpperCase()}
              </span>
            </div>

            {standing.incidents.length > 0 && (
              <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden">
                {standing.incidents.map((inc) => (
                  <div key={inc.id} className="p-3 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-foreground">{inc.colonyName}</span>
                      <div className="text-2xs text-muted-foreground">{inc.reason}</div>
                    </div>
                    <span className="text-xss text-muted-foreground font-mono">
                      {new Date(inc.createdAt).toLocaleDateString(
                        locale === 'en' ? 'en-US' : 'id-ID',
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
