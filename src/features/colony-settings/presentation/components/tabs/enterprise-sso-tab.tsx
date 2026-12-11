import { useState } from 'react';
import { Building2, Crown } from 'lucide-react';
import { SettingsBadge, SettingsPageHeader } from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { subscriptionsApi } from '@/features/billing/data/datasources/subscriptions-api';
import { getEffectivePlanId } from '@/features/billing/lib/plan-entitlements';
import { EnterpriseSsoTierBanner } from '@/features/colony-settings/presentation/components/tabs/enterprise-sso/enterprise-sso-tier-banner';
import { EnterpriseSsoProviderSection } from '@/features/colony-settings/presentation/components/tabs/enterprise-sso/enterprise-sso-provider-section';
import { EnterpriseSsoDomainSection } from '@/features/colony-settings/presentation/components/tabs/enterprise-sso/enterprise-sso-domain-section';
import { EnterpriseSsoChannelSection } from '@/features/colony-settings/presentation/components/tabs/enterprise-sso/enterprise-sso-channel-section';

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

      <EnterpriseSsoTierBanner
        isRoyal={isRoyal}
        isUpgrading={isUpgrading}
        onUpgrade={handleUpgradeToRoyal}
        onCancelRoyal={() => onUpdateColony(activeColony.id, { tier: 'free' })}
        t={t}
      />

      {/* Main SSO Controls (Always available if Royal, or previewable) */}
      <div className={cn('space-y-6', !isRoyal && 'opacity-60 pointer-events-none')}>
        <EnterpriseSsoProviderSection
          ssoEnabled={ssoEnabled}
          setSsoEnabled={setSsoEnabled}
          ssoProvider={ssoProvider}
          setSsoProvider={setSsoProvider}
          t={t}
        />

        <EnterpriseSsoDomainSection
          domains={domains}
          newDomainInput={newDomainInput}
          setNewDomainInput={setNewDomainInput}
          onAddDomain={handleAddDomain}
          onRemoveDomain={handleRemoveDomain}
          verificationToken={verificationToken}
          domainVerified={domainVerified}
          isVerifying={isVerifying}
          onCopyToken={handleCopyToken}
          onVerifyDns={handleVerifyDns}
          t={t}
        />

        <EnterpriseSsoChannelSection
          defaultChannelId={defaultChannelId}
          setDefaultChannelId={setDefaultChannelId}
          textChannels={textChannels}
          ssoEnforced={ssoEnforced}
          setSsoEnforced={setSsoEnforced}
          isSaving={isSaving}
          onSave={handleSaveSettings}
          t={t}
        />
      </div>
    </div>
  );
}
