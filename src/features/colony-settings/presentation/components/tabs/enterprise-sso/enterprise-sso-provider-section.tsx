import { ShieldCheck, Radio } from 'lucide-react';
import {
  SettingsChoiceCard,
  SettingsFormLabel,
  SettingsToggleCard,
} from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';

type SsoProvider = 'google_workspace' | 'microsoft_azure' | 'okta' | 'generic_oidc';

interface EnterpriseSsoProviderSectionProps {
  ssoEnabled: boolean;
  setSsoEnabled: (value: boolean) => void;
  ssoProvider: SsoProvider;
  setSsoProvider: (value: SsoProvider) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function EnterpriseSsoProviderSection({
  ssoEnabled,
  setSsoEnabled,
  ssoProvider,
  setSsoProvider,
  t,
}: EnterpriseSsoProviderSectionProps) {
  return (
    <>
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
                onClick={() => setSsoProvider(p.id as SsoProvider)}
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
                <span className="text-xss text-muted-foreground mt-1 truncate block">
                  {t(p.desc)}
                </span>
              </SettingsChoiceCard>
            );
          })}
        </div>
      </div>
    </>
  );
}
