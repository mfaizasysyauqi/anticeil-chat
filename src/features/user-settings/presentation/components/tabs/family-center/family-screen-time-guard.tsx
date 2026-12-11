import { useEffect, useState } from 'react';
import { Clock, ShieldAlert, LogOut } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useSocket } from '@/core/providers/socket-provider';
import { useTranslation } from '@/core/i18n/index';
import { authenticationSession } from '@/features/chat/presentation/hooks/chat-init.shared';
import { securityApi, type ActiveTeenRestrictions } from '@/features/user-settings/data/datasources/security-api';

export function FamilyScreenTimeGuard() {
  const { t } = useTranslation();
  const socket = useSocket();
  const [restrictions, setRestrictions] = useState<ActiveTeenRestrictions | null>(null);

  const syncRestrictions = async () => {
    const token = authenticationSession.getToken();
    if (!token) {
      setRestrictions(null);
      return;
    }
    try {
      const state = await securityApi.getFamilyState();
      setRestrictions(state.activeRestrictions || null);
    } catch {}
  };

  useEffect(() => {
    void syncRestrictions();

    const onUpdated = () => void syncRestrictions();
    window.addEventListener('anticeil_family_updated', onUpdated);
    if (socket) {
      socket.on('FAMILY_CENTER_UPDATED', onUpdated);
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && authenticationSession.getToken()) {
        securityApi
          .pingScreenTime(1)
          .then((res) => {
            if (res?.activeRestrictions) setRestrictions(res.activeRestrictions);
          })
          .catch(() => {});
      }
    }, 60_000);

    return () => {
      window.removeEventListener('anticeil_family_updated', onUpdated);
      if (socket) socket.off('FAMILY_CENTER_UPDATED', onUpdated);
      window.clearInterval(interval);
    };
  }, [socket]);

  if (!restrictions?.isSupervised || !restrictions?.isScreenTimeBlocked) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-[220] bg-background/95 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center space-y-4 shadow-2xl">
        <div className="mx-auto size-12 rounded-2xl bg-warning/15 border border-warning/30 flex items-center justify-center text-warning-text">
          <Clock className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-foreground">
            {t('Waktu Istirahat Family Center')}
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {restrictions.screenTimeReason ||
              t('Akses Anticeil sementara dijeda sesuai jadwal Waktu Layar yang diatur Wali.')}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-muted/40 border border-border/60 text-xs space-y-1 text-left">
          {restrictions.blockedByGuardianName && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{t('Diatur oleh Wali')}</span>
              <span className="font-semibold text-foreground">{restrictions.blockedByGuardianName}</span>
            </div>
          )}
          {restrictions.screenTimeUnlockLabel && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{t('Status Akses')}</span>
              <span className="font-semibold text-primary">{restrictions.screenTimeUnlockLabel}</span>
            </div>
          )}
          {restrictions.dailyLimitMinutes && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{t('Pemakaian Hari Ini')}</span>
              <span className="font-semibold text-foreground">
                {restrictions.usedMinutesToday} / {restrictions.dailyLimitMinutes} {t('menit')}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void syncRestrictions()}
            className="h-9 px-3.5 text-xs font-semibold cursor-pointer gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>{t('Periksa Ulang Jadwal')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={() => {
              authenticationSession.clearSession();
              window.location.href = '/applications';
            }}
            className="h-9 px-3.5 text-xs font-semibold cursor-pointer gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t('Keluar')}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
