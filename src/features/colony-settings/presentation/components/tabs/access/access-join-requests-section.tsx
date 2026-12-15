import { Users, Clock, Check, X, UserCheck } from 'lucide-react';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
  SettingsFilterGroup,
} from '@/shared/ui/settings-ui';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import type { ColonyJoinRequest } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';

interface AccessApplicationsSectionProps {
  pendingCount: number;
  requestFilter: 'all' | 'pending' | 'approved' | 'rejected';
  onAppFilterChange: (value: 'all' | 'pending' | 'approved' | 'rejected') => void;
  isLoadingRequests: boolean;
  filteredJoinRequests: ColonyJoinRequest[];
  processingRequestId: string | null;
  onApprove: (requestId: string) => void;
  onReject: (requestId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AccessJoinRequestsSection({
  pendingCount,
  requestFilter,
  onAppFilterChange,
  isLoadingRequests,
  filteredJoinRequests,
  processingRequestId,
  onApprove,
  onReject,
  t,
}: AccessApplicationsSectionProps) {
  const { t: tx, locale } = useTranslation();

  return (
    <div className="space-y-3 pt-2">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="space-y-0.5">
          <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Users className="size-4 text-primary" />
            <span>{t('Permohonan Masuk Menunggu Persetujuan')}</span>
            {pendingCount > 0 && (
              <SettingsBadge tone="primary">
                {tx('{{count}} Menunggu', { count: pendingCount })}
              </SettingsBadge>
            )}
          </h4>
          <p className="text-xs text-muted-foreground">
            {t('Tinjau jawaban calon anggota dan tentukan penerimaan atau penolakan.')}
          </p>
        </div>

        <SettingsFilterGroup
          value={requestFilter}
          onChange={onAppFilterChange}
          options={[
            { value: 'all', label: t('Semua') },
            { value: 'pending', label: t('menunggu') },
            { value: 'approved', label: t('disetujui') },
            { value: 'rejected', label: t('ditolak') },
          ]}
        />
      </div>

      <div className="space-y-2.5">
        {isLoadingRequests ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            {t('Memuat daftar permohonan...')}
          </div>
        ) : filteredJoinRequests.length === 0 ? (
          <SettingsEmptyState
            icon={<UserCheck className="size-5" />}
            title={t('Tidak ada permohonan keanggotaan')}
            description={
              requestFilter === 'pending'
                ? t('Semua permohonan telah ditindaklanjuti.')
                : t('Belum ada pengguna yang mengajukan permohonan.')
            }
          />
        ) : (
          filteredJoinRequests.map((request) => (
            <SettingsCard
              key={request.id}
              padding="md"
              className="space-y-3 hover:border-foreground/45"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar className="size-8 border border-border shrink-0">
                    <AvatarImage src={request.userAvatar || undefined} />
                    <AvatarFallback className="text-2xs font-bold bg-transparent border border-primary/50 text-primary">
                      {request.userName.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground truncate">
                        {request.userName}
                      </span>
                      <span className="text-xss text-muted-foreground font-mono">
                        {tx('ID: {{id}}', { id: request.userId.substring(0, 8) })}
                      </span>
                    </div>
                    <span className="text-xss text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Clock className="size-3 inline" />
                      {new Date(request.createdAt).toLocaleString(locale === 'en' ? 'en-US' : 'id-ID', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <SettingsBadge
                    tone={
                      request.status === 'pending'
                        ? 'primary'
                        : request.status === 'approved'
                          ? 'success'
                          : 'destructive'
                    }
                    className="capitalize"
                  >
                    {request.status}
                  </SettingsBadge>

                  {request.status === 'pending' && (
                    <div className="flex items-center gap-1.5 ml-1">
                      <SettingsButton
                        size="xs"
                        variant="primary"
                        onClick={() => onApprove(request.id)}
                        disabled={processingRequestId === request.id}
                      >
                        <Check className="size-3" />
                        <span>{t('Setujui')}</span>
                      </SettingsButton>
                      <SettingsButton
                        size="xs"
                        variant="destructive"
                        onClick={() => onReject(request.id)}
                        disabled={processingRequestId === request.id}
                      >
                        <X className="size-3" />
                        <span>{t('Tolak')}</span>
                      </SettingsButton>
                    </div>
                  )}
                </div>
              </div>

              {request.answers && Object.keys(request.answers).length > 0 && (
                <div className="p-2.5 rounded-lg bg-transparent border border-border/60 space-y-1.5 text-xs">
                  <span className="text-xss font-semibold text-muted-foreground label-caps block">
                    {t('Jawaban Seleksi:')}
                  </span>
                  {Object.entries(request.answers).map(([key, val]) => (
                    <div key={key} className="space-y-0.5">
                      <p className="text-2xs text-muted-foreground font-medium">
                        {key}:
                      </p>
                      <p className="text-xs text-foreground pl-2 border-l border-primary/50 leading-relaxed">
                        {val}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SettingsCard>
          ))
        )}
      </div>
    </div>
  );
}
