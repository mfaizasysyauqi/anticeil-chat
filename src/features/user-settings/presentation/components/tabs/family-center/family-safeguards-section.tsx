import type { Dispatch, SetStateAction } from 'react';
import { Shield } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import type { FamilySafeguardsConfig } from '@/features/user-settings/data/datasources/security-api';

interface FamilySafeguardsSectionProps {
  safeguards: FamilySafeguardsConfig;
  setSafeguards: Dispatch<SetStateAction<FamilySafeguardsConfig>>;
}

export function FamilySafeguardsSection({
  safeguards,
  setSafeguards,
}: FamilySafeguardsSectionProps) {
  const { t } = useTranslation();

  return (
    <div className="p-4 rounded-xl border border-border bg-card space-y-3">
      <div className="flex items-start gap-3 pb-2 border-b border-border/60">
        <div className="size-8 rounded-lg bg-success/10 text-success-text flex items-center justify-center shrink-0 mt-0.5">
          <Shield className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-foreground">{t('Pengaturan Akun & Keamanan Remaja')}</h4>
          <p className="text-2xs text-muted-foreground leading-relaxed mt-0.5">
            {t('Kunci filter keamanan di akun remaja agar tidak dapat dilonggarkan secara sepihak tanpa persetujuan Wali.')}
          </p>
        </div>
      </div>

      {[
        {
          key: 'lockSensitiveFilters' as const,
          title: t('Kunci Filter Konten Sensitif (Blur Otomatis)'),
          desc: t('Mencegah remaja menonaktifkan filter konten dewasa atau kekerasan di Izin Pesan.'),
        },
        {
          key: 'blockMatureMedia' as const,
          title: t('Blokir Penuh Media Seksual Dewasa'),
          desc: t('Memaksa filter media dewasa ke mode Blokir di DM dan saluran Colony.'),
        },
        {
          key: 'blockGraphicMedia' as const,
          title: t('Blokir Penuh Media Kekerasan / Grafis'),
          desc: t('Memaksa filter media grafis mengganggu ke mode Blokir di seluruh percakapan.'),
        },
        {
          key: 'restrictDmsToFriendsOnly' as const,
          title: t('Batasi Pesan Langsung (Hanya dari Teman)'),
          desc: t('Menonaktifkan DM langsung dari orang asing atau anggota Colony yang bukan teman.'),
        },
        {
          key: 'restrictFriendRequests' as const,
          title: t('Batasi Permintaan Pertemanan Publik'),
          desc: t('Menonaktifkan permintaan pertemanan dari Semua Orang.'),
        },
        {
          key: 'blockAgeRestrictedCommands' as const,
          title: t('Blokir Perintah & Aplikasi 18+'),
          desc: t('Menonaktifkan akses perintah bot/aplikasi berlabel usia dewasa di DM.'),
        },
        {
          key: 'blockNsfwColonies' as const,
          title: t('Blokir Akses Colony 18+ (NSFW)'),
          desc: t('Melarang akun remaja melihat atau bergabung dengan Colony berlabel pembatasan usia dewasa.'),
        },
      ].map((item) => (
        <div key={item.key} className="flex items-center justify-between gap-4 py-1.5">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">{item.title}</div>
            <div className="text-2xs text-muted-foreground">{item.desc}</div>
          </div>
          <Switch
            checked={safeguards[item.key]}
            onCheckedChange={(val) => setSafeguards((p) => ({ ...p, [item.key]: val }))}
          />
        </div>
      ))}
    </div>
  );
}
