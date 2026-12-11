import { CheckCircle2, Copy, Plus, Trash2, Globe, Clock } from 'lucide-react';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
  SettingsField,
  SettingsInput,
} from '@/shared/ui/settings-ui';

interface EnterpriseSsoDomainSectionProps {
  domains: string[];
  newDomainInput: string;
  setNewDomainInput: (value: string) => void;
  onAddDomain: () => void;
  onRemoveDomain: (domain: string) => void;
  verificationToken: string;
  domainVerified: boolean;
  isVerifying: boolean;
  onCopyToken: () => void;
  onVerifyDns: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function EnterpriseSsoDomainSection({
  domains,
  newDomainInput,
  setNewDomainInput,
  onAddDomain,
  onRemoveDomain,
  verificationToken,
  domainVerified,
  isVerifying,
  onCopyToken,
  onVerifyDns,
  t,
}: EnterpriseSsoDomainSectionProps) {
  return (
    <>
      {/* Allowed Email Domains */}
      <SettingsField
        label={t('Domain Email Perusahaan yang Diizinkan')}
        action={
          <span className="text-2xs text-muted-foreground font-mono">
            {domains.length} {t('domain terdaftar')}
          </span>
        }
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground select-none">
              @
            </span>
            <SettingsInput
              type="text"
              placeholder={t('perusahaan.com atau kantor.id...')}
              value={newDomainInput}
              onChange={(e) => setNewDomainInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onAddDomain();
                }
              }}
              className="pl-7"
            />
          </div>
          <SettingsButton
            variant="primary"
            size="default"
            onClick={onAddDomain}
            className="w-full sm:w-auto shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            {t('Tambah Domain')}
          </SettingsButton>
        </div>

        {/* List of active domains */}
        {domains.length > 0 ? (
          <div className="flex flex-wrap gap-2 pt-1">
            {domains.map((d) => (
              <div
                key={d}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-transparent border border-border text-xs text-foreground font-medium max-w-full"
              >
                <Globe className="h-3.5 w-3.5 text-primary shrink-0" />
                <span className="truncate">@{d}</span>
                <button
                  type="button"
                  onClick={() => onRemoveDomain(d)}
                  className="text-muted-foreground hover:text-destructive transition-colors ml-1 p-0.5 cursor-pointer shrink-0"
                  title={t('Hapus domain')}
                  aria-label={t('Hapus domain')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <SettingsEmptyState
            className="py-5"
            description={t('Belum ada domain perusahaan yang didaftarkan. Tambahkan domain seperti "tokopedia.com".')}
          />
        )}
      </SettingsField>

      {/* DNS TXT Verification Section */}
      <SettingsCard padding="md" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-warning shrink-0" />
              <span>{t('Verifikasi Kepemilikan Domain (DNS TXT Record)')}</span>
            </div>
            <p className="text-2xs text-muted-foreground leading-relaxed">
              {t('Cegah domain hijacking dengan memverifikasi kepemilikan DNS domain Anda.')}
            </p>
          </div>
          {domainVerified ? (
            <SettingsBadge tone="success" className="text-2xs self-start sm:self-auto">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t('Terverifikasi')}
            </SettingsBadge>
          ) : (
            <SettingsBadge tone="warning" className="text-2xs self-start sm:self-auto">
              <Clock className="h-3.5 w-3.5" />
              {t('Menunggu Verifikasi')}
            </SettingsBadge>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pt-1 text-xs">
          <div className="p-2.5 rounded-lg bg-transparent border border-border">
            <span className="text-xss text-muted-foreground block">{t('Tipe Record')}</span>
            <span className="font-mono font-semibold text-foreground">TXT</span>
          </div>
          <div className="p-2.5 rounded-lg bg-transparent border border-border">
            <span className="text-xss text-muted-foreground block">{t('Host / Name')}</span>
            <span className="font-mono font-semibold text-foreground">{t('@ atau _anticeil')}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-lg bg-transparent border border-border">
          <div className="flex-1 min-w-0">
            <span className="text-xss text-muted-foreground block">{t('Nilai TXT Record')}</span>
            <span className="font-mono text-xs text-foreground truncate block select-all">
              {verificationToken}
            </span>
          </div>
          <SettingsButton
            variant="outline"
            size="sm"
            onClick={onCopyToken}
            className="shrink-0 w-full sm:w-auto"
          >
            <Copy className="h-3.5 w-3.5" />
            {t('Salin')}
          </SettingsButton>
        </div>

        <div className="flex flex-col sm:flex-row sm:justify-end pt-1">
          <SettingsButton
            variant={domainVerified ? 'success' : 'outline'}
            size="sm"
            disabled={isVerifying || domainVerified}
            onClick={onVerifyDns}
            className="w-full sm:w-auto"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {domainVerified
              ? t('Domain Sudah Terverifikasi')
              : isVerifying
              ? t('Memeriksa DNS...')
              : t('Verifikasi DNS Sekarang')}
          </SettingsButton>
        </div>
      </SettingsCard>
    </>
  );
}
