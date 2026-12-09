import React, { useState } from 'react';
import {
  Building2,
  Crown,
  CheckCircle2,
  Copy,
  Plus,
  Trash2,
  ShieldCheck,
  Lock,
  Globe,
  Radio,
  Clock,
} from 'lucide-react';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsChoiceCard,
  SettingsEmptyState,
  SettingsField,
  SettingsFormDropdown,
  SettingsFormLabel,
  SettingsInput,
  SettingsPageHeader,
  SettingsToggleCard,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Colony, ColonyChannel } from '@/chat/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { subscriptionsApi } from '@/features/billing/api/subscriptions-api';
import {
  formatPlanIdr,
  getEffectivePlanId,
  getPaidPlanById,
} from '@/features/billing/lib/plan-entitlements';

interface EnterpriseSsoTabProps {
  activeColony: Colony;
  channels: ColonyChannel[];
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function EnterpriseSsoTab({
  activeColony,
  channels,
  onUpdateColony,
  t,
}: EnterpriseSsoTabProps) {
  const currentTier = activeColony.tier || 'free';
  const isRoyal = currentTier === 'royal';

  const [ssoEnabled, setSsoEnabled] = useState(activeColony.ssoEnabled ?? true);
  const [ssoProvider, setSsoProvider] = useState<
    'google_workspace' | 'microsoft_azure' | 'okta' | 'generic_oidc'
  >(activeColony.ssoProvider || 'google_workspace');
  const [domains, setDomains] = useState<string[]>(
    activeColony.allowedEmailDomains || []
  );
  const [newDomainInput, setNewDomainInput] = useState('');
  const [defaultChannelId, setDefaultChannelId] = useState(
    activeColony.defaultChannelId ||
      channels.find((c) => c.type === 'text')?.id ||
      ''
  );
  const [domainVerified, setDomainVerified] = useState(
    activeColony.domainVerified ?? false
  );
  const [verificationToken, setVerificationToken] = useState(
    activeColony.domainVerificationToken ||
      `anticeil-verify=${activeColony.id.slice(0, 8)}`
  );
  const [ssoEnforced, setSsoEnforced] = useState(
    activeColony.ssoEnforced ?? false
  );
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const textChannels = channels.filter((c) => !c.type || c.type === 'text');

  const activateRoyalOnColony = async () => {
    await onUpdateColony(activeColony.id, {
      tier: 'royal',
      ssoEnabled: true,
      domainVerificationToken: verificationToken,
    });
    toast.success(
      t('Selamat! Colony Anda telah berhasil di-upgrade ke Tier Royal 👑'),
      {
        description: t(
          'Fitur Enterprise SSO dan Domain Capture kini telah aktif.'
        ),
      }
    );
  };

  const handleUpgradeToRoyal = async () => {
    setIsUpgrading(true);
    try {
      const currentSub = await subscriptionsApi.getSubscription().catch(() => null);
      if (getEffectivePlanId(currentSub) === 'royal_enterprise') {
        await activateRoyalOnColony();
        return;
      }

      await subscriptionsApi.runGatewayCheckout({
        mayarPayload: { plan: 'royal_enterprise', colonyId: activeColony.id },
        createMidtransToken: () => subscriptionsApi.createMidtransToken('royal_enterprise'),
        verifyMidtransPayment: (orderId) => subscriptionsApi.verifyMidtransPayment(orderId),
        mayarOpenMessage: t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran Royal Enterprise untuk mengaktifkan SSO.'),
        verifyLoadingMessage: t('Memverifikasi pembayaran Royal Enterprise...'),
        pendingMessage: t('Pembayaran pending. Selesaikan pembayaran di QRIS/VA lalu coba aktifkan kembali.'),
        redirectMessage: t('Selesaikan pembayaran Royal Enterprise di tab baru, lalu cek status di menu Tagihan.'),
        onDone: () => setIsUpgrading(false),
        onVerified: async () => {
          await subscriptionsApi.getSubscription().catch(() => null);
          await activateRoyalOnColony();
        },
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengaktifkan Tier Royal.'));
    } finally {
      setIsUpgrading(false);
    }
  };

  const handleAddDomain = () => {
    let clean = newDomainInput.trim().toLowerCase();
    if (!clean) return;
    if (clean.includes('@')) {
      clean = clean.split('@')[1];
    }
    // Remove protocol or slashes if user pasted url
    clean = clean.replace(/^(https?:\/\/)?(www\.)?/, '').split('/')[0];

    if (!clean.includes('.')) {
      toast.error(t('Format domain tidak valid. Contoh: perusahaan.com'));
      return;
    }

    if (domains.includes(clean)) {
      toast.info(t('Domain sudah ada dalam daftar.'));
      return;
    }

    const next = [...domains, clean];
    setDomains(next);
    setNewDomainInput('');
  };

  const handleRemoveDomain = (domainToRemove: string) => {
    setDomains(domains.filter((d) => d !== domainToRemove));
  };

  const handleCopyToken = () => {
    navigator.clipboard.writeText(verificationToken);
    toast.success(t('Token verifikasi TXT berhasil disalin ke clipboard!'));
  };

  const handleVerifyDns = async () => {
    const primaryDomain = domains[0];
    if (!primaryDomain) {
      toast.error(t('Tambahkan minimal satu domain perusahaan sebelum memverifikasi DNS.'));
      return;
    }
    setIsVerifying(true);
    try {
      const res = await colonyApi.verifyColonyDomain(
        activeColony.id,
        primaryDomain
      );
      if (res.success) {
        setDomainVerified(true);
        if (res.token) setVerificationToken(res.token);
        await onUpdateColony(activeColony.id, {
          domainVerified: true,
          domainVerificationToken: res.token || verificationToken,
        });
        toast.success(
          t('DNS Record berhasil diverifikasi! Domain terotentikasi secara sah 🛡️')
        );
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memverifikasi DNS domain. Pastikan TXT record sudah terpasang.'));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      await onUpdateColony(activeColony.id, {
        tier: isRoyal ? 'royal' : currentTier,
        ssoEnabled,
        ssoProvider,
        allowedEmailDomains: domains,
        defaultChannelId,
        domainVerified,
        domainVerificationToken: verificationToken,
        ssoEnforced,
      });
      toast.success(t('Pengaturan Enterprise & SSO berhasil disimpan!'));
    } catch {
      toast.error(t('Gagal menyimpan pengaturan.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 w-full max-w-full min-w-0">
      {/* Header - Responsive across Mobile, Tablet, Desktop */}
      <SettingsPageHeader
        icon={<Building2 className="h-5 w-5 text-warning" />}
        title={<span className="truncate">{t('Enterprise SSO & Domain Capture')}</span>}
        badge={
          isRoyal ? (
            <SettingsBadge tone="warning" className="px-2.5 py-0.5 text-xs">
              <Crown className="h-3 w-3" />
              {t('ROYAL TIER')}
            </SettingsBadge>
          ) : undefined
        }
        description={t(
          'The SSO Wall & Domain Capture Pattern: Karyawan otomatis bergabung ke colony saat login dengan email perusahaan tanpa butuh link undangan.'
        )}
      />

      {/* Tier Royal Status / Upgrade Banner */}
      {!isRoyal ? (
        <SettingsCard tone="warning" padding="lg" className="space-y-4 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 pointer-events-none opacity-[0.06] hidden sm:block">
            <Crown className="w-48 h-48 text-warning" />
          </div>

          <div className="flex flex-col sm:flex-row items-start gap-3">
            <div className="p-2.5 sm:p-3 rounded-xl border border-warning/40 text-warning bg-transparent shrink-0">
              <Crown className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
                {t('Buka Akses Tier Royal (Enterprise Sovereign)')}
              </h3>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed max-w-xl">
                {t(
                  'Tier Royal didesain untuk perusahaan dan organisasi profesional. Dapatkan integrasi SSO terpusat, Domain Capture instan untuk seluruh karyawan, audit log tak terbatas, dan dukungan SLA prioritas.'
                )}
              </p>
            </div>
          </div>

          {/* Perks Grid - 1 Col on Mobile, 2 Cols on Tablet & Desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 pt-1">
            <div className="flex items-center gap-2 text-xs text-foreground/90 bg-transparent p-2.5 rounded-lg border border-border">
              <CheckCircle2 className="h-4 w-4 text-warning shrink-0" />
              <span className="truncate">{t('Zero-friction JIT onboarding via email kantor')}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-foreground/90 bg-transparent p-2.5 rounded-lg border border-border">
              <CheckCircle2 className="h-4 w-4 text-warning shrink-0" />
              <span className="truncate">{t('Dukungan Google Workspace, Microsoft 365, & Okta')}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-foreground/90 bg-transparent p-2.5 rounded-lg border border-border">
              <CheckCircle2 className="h-4 w-4 text-warning shrink-0" />
              <span className="truncate">{t('Verifikasi kepemilikan domain via DNS TXT Record')}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-foreground/90 bg-transparent p-2.5 rounded-lg border border-border">
              <CheckCircle2 className="h-4 w-4 text-warning shrink-0" />
              <span className="truncate">{t('10x Colony Boosts gratis & unlimited cloud storage')}</span>
            </div>
          </div>

          {/* Pricing & CTA Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-warning/30">
            <div>
              <span className="text-[11px] sm:text-xs text-muted-foreground">
                {t('Investasi Enterprise')}
              </span>
              <div className="text-sm sm:text-base font-bold text-foreground">
                {formatPlanIdr(getPaidPlanById('royal_enterprise').monthlyPriceIdr)}{' '}
                <span className="text-xs text-muted-foreground font-normal">
                  {t('/ colony / bulan')}
                </span>
              </div>
            </div>
            <SettingsButton
              variant="warning"
              size="default"
              onClick={handleUpgradeToRoyal}
              disabled={isUpgrading}
              className="w-full sm:w-auto px-5"
            >
              {isUpgrading
                ? t('Mengaktifkan Tier Royal...')
                : t('Upgrade ke Tier Royal Sekarang 👑')}
            </SettingsButton>
          </div>
        </SettingsCard>
      ) : (
        <SettingsCard
          tone="warning"
          padding="md"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start sm:items-center gap-3">
            <div className="p-2 sm:p-2.5 rounded-xl border border-warning/40 text-warning bg-transparent shrink-0">
              <Crown className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-foreground flex items-center gap-1.5 flex-wrap">
                <span>{t('Colony Aktif di Tier Royal 👑')}</span>
                <SettingsBadge tone="success">
                  {t('Sovereign Enterprise')}
                </SettingsBadge>
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {t('Domain capture dan JIT employee auto-join diaktifkan untuk colony ini.')}
              </div>
            </div>
          </div>
          <SettingsButton
            variant="destructive"
            size="sm"
            onClick={() => onUpdateColony(activeColony.id, { tier: 'free' })}
            className="w-full sm:w-auto shrink-0"
          >
            {t('Batalkan Tier Royal')}
          </SettingsButton>
        </SettingsCard>
      )}

      {/* Main SSO Controls (Always available if Royal, or previewable) */}
      <div className={cn('space-y-6', !isRoyal && 'opacity-60 pointer-events-none')}>
        {/* Toggle SSO */}
        <SettingsToggleCard
          icon={<ShieldCheck className="h-4 w-4 text-primary" />}
          title={t('Aktifkan SSO & Domain Auto-Join')}
          description={t(
            'Saat diaktifkan, siapapun yang login dengan email domain yang terdaftar akan otomatis menjadi anggota Colony ini.'
          )}
          checked={ssoEnabled}
          onCheckedChange={setSsoEnabled}
        />

        {/* Identity Provider Selection - 1 Col Mobile, 2 Col Tablet, 4 Col Desktop */}
        <div className="space-y-3">
          <SettingsFormLabel>{t('Penyedia Identitas SSO (IdP)')}</SettingsFormLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            {[
              { id: 'google_workspace', label: 'Google Workspace', desc: 'Google OAuth & Directory' },
              { id: 'microsoft_azure', label: 'Microsoft 365', desc: 'Entra ID (Azure AD)' },
              { id: 'okta', label: 'Okta / JumpCloud', desc: 'SAML 2.0 & OIDC' },
              { id: 'generic_oidc', label: 'Generic OIDC', desc: 'Custom SAML / OpenID' },
            ].map((p) => {
              const active = ssoProvider === p.id;
              return (
                <SettingsChoiceCard
                  key={p.id}
                  selected={active}
                  onClick={() => setSsoProvider(p.id as any)}
                  className="p-3 flex flex-col justify-between min-h-[4.5rem] sm:min-h-[5rem]"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-bold text-foreground truncate pr-2">{p.label}</span>
                    <Radio
                      className={cn(
                        'h-3.5 w-3.5 shrink-0',
                        active ? 'text-primary' : 'text-muted-foreground/30'
                      )}
                    />
                  </div>
                  <span className="text-[10px] text-muted-foreground mt-1 truncate block">
                    {t(p.desc)}
                  </span>
                </SettingsChoiceCard>
              );
            })}
          </div>
        </div>

        {/* Allowed Email Domains */}
        <SettingsField
          label={t('Domain Email Perusahaan yang Diizinkan')}
          action={
            <span className="text-[11px] text-muted-foreground font-mono">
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
                    handleAddDomain();
                  }
                }}
                className="pl-7"
              />
            </div>
            <SettingsButton
              variant="primary"
              size="default"
              onClick={handleAddDomain}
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
                    onClick={() => handleRemoveDomain(d)}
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
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {t('Cegah domain hijacking dengan memverifikasi kepemilikan DNS domain Anda.')}
              </p>
            </div>
            {domainVerified ? (
              <SettingsBadge tone="success" className="text-[11px] self-start sm:self-auto">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t('Terverifikasi')}
              </SettingsBadge>
            ) : (
              <SettingsBadge tone="warning" className="text-[11px] self-start sm:self-auto">
                <Clock className="h-3.5 w-3.5" />
                {t('Menunggu Verifikasi')}
              </SettingsBadge>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pt-1 text-xs">
            <div className="p-2.5 rounded-lg bg-transparent border border-border">
              <span className="text-[10px] text-muted-foreground block">{t('Tipe Record')}</span>
              <span className="font-mono font-semibold text-foreground">TXT</span>
            </div>
            <div className="p-2.5 rounded-lg bg-transparent border border-border">
              <span className="text-[10px] text-muted-foreground block">{t('Host / Name')}</span>
              <span className="font-mono font-semibold text-foreground">{t('@ atau _anticeil')}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-lg bg-transparent border border-border">
            <div className="flex-1 min-w-0">
              <span className="text-[10px] text-muted-foreground block">{t('Nilai TXT Record')}</span>
              <span className="font-mono text-xs text-foreground truncate block select-all">
                {verificationToken}
              </span>
            </div>
            <SettingsButton
              variant="outline"
              size="sm"
              onClick={handleCopyToken}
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
              onClick={handleVerifyDns}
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

        {/* Default Landing Channel */}
        <SettingsFormDropdown
          label={t('Saluran Onboarding Karyawan Pertama Kali')}
          description={t('Karyawan yang baru pertama kali login akan langsung diarahkan ke saluran ini.')}
          value={defaultChannelId}
          onChange={(val) => setDefaultChannelId(val)}
          options={textChannels.map((c) => ({
            value: c.id,
            label: `#${c.name}`,
          }))}
        />

        {/* Enforce SSO Switch */}
        <SettingsToggleCard
          icon={<Lock className="h-4 w-4 text-warning" />}
          title={t('Wajibkan Autentikasi SSO (Enforce SSO)')}
          description={t(
            'Tolak akses bagi siapapun yang masuk tanpa email perusahaan yang terverifikasi. Link undangan publik akan dinonaktifkan.'
          )}
          checked={ssoEnforced}
          onCheckedChange={setSsoEnforced}
        />

        {/* Save button - Mobile full width, Desktop right aligned */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-2 pt-4 border-t border-border">
          <SettingsButton
            variant="primary"
            size="default"
            onClick={handleSaveSettings}
            disabled={isSaving}
            className="w-full sm:w-auto px-6"
          >
            {isSaving ? t('Menyimpan...') : t('Simpan Perubahan Enterprise')}
          </SettingsButton>
        </div>
      </div>
    </div>
  );
}
