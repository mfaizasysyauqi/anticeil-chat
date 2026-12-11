import { Users, Globe, LockKeyhole, Shield, ChevronRight } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { PrivacySettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface PrivacyProfileSectionProps {
  privacySettings: PrivacySettings;
  onUpdatePrivacy: (partial: Partial<PrivacySettings>, syncWidgets?: Record<string, boolean>) => void;
  onNavigateSection?: (section: string) => void;
}

export function PrivacyProfileSection({
  privacySettings,
  onUpdatePrivacy,
  onNavigateSection,
}: PrivacyProfileSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="privacy-profile" className="space-y-4 scroll-mt-4">
      <div>
        <h3 className="text-base font-bold text-foreground mb-1">
          {t('Profile Privacy')}
        </h3>
        <p className="text-2xs text-muted-foreground leading-relaxed">
          {t('Kontrol siapa yang dapat melihat profil Anda — termasuk bio dan akun yang terhubung.')}
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
        <div className="p-4 space-y-2.5">
          <div>
            <div className="text-xs font-semibold text-foreground">
              {t('Visibilitas Detail Profil')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Tentukan siapa yang dapat melihat bio, status kustom, dan informasi profil Anda.')}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              {
                id: 'everyone',
                label: t('Semua Orang'),
                desc: t('Siapa pun yang melihat profil'),
                icon: Globe,
              },
              {
                id: 'colonies',
                label: t('Teman & Colony'),
                desc: t('Hanya teman & anggota colony sama'),
                icon: Users,
              },
              {
                id: 'friends',
                label: t('Hanya Teman'),
                desc: t('Sembunyikan dari non-teman'),
                icon: LockKeyhole,
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = (privacySettings.profileVisibility || 'everyone') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdatePrivacy({ profileVisibility: opt.id as any })}
                  className={cn(
                    'p-2.5 rounded-lg border text-left transition-all cursor-pointer flex flex-col gap-0.5',
                    active
                      ? 'border-sidebar-primary bg-sidebar-primary/10 text-sidebar-primary font-bold'
                      : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/50',
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs">
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{opt.label}</span>
                  </div>
                  <div className="text-xss opacity-75 font-normal">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Tampilkan Akun Terhubung di Profil')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Perlihatkan layanan terhubung seperti GitHub di kartu profil Anda.')}
            </div>
          </div>
          <Switch
            checked={privacySettings.showConnectedAccounts !== false}
            onCheckedChange={(checked) =>
              onUpdatePrivacy({ showConnectedAccounts: checked }, { showConnections: checked })
            }
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Tampilkan Aktivitas Terkini di Profil')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Tampilkan status aplikasi atau aktivitas berjalan pada kartu profil Anda.')}
            </div>
          </div>
          <Switch
            checked={privacySettings.showProfileActivity !== false}
            onCheckedChange={(checked) =>
              onUpdatePrivacy({ showProfileActivity: checked }, { showActivity: checked })
            }
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Sembunyikan Email & Nomor Telepon')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Pastikan email dan nomor telepon Anda tidak terlihat saat pengguna lain membuka dialog profil Anda.')}
            </div>
          </div>
          <Switch
            checked={Boolean(privacySettings.hideEmailAndPhone)}
            onCheckedChange={(checked) => onUpdatePrivacy({ hideEmailAndPhone: checked })}
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Izinkan DM dari anggota colony')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Anggota colony yang sama dapat mengirim pesan langsung ke akun Anda.')}
            </div>
          </div>
          <Switch
            checked={privacySettings.allowDmsFromServerMembers}
            onCheckedChange={(checked) => onUpdatePrivacy({ allowDmsFromServerMembers: checked })}
          />
        </div>
      </div>

      {onNavigateSection && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateSection('permissions')}
            className="flex items-center justify-between p-3 rounded-xl border border-border/80 bg-card hover:bg-muted/40 transition-colors cursor-pointer text-left group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Shield className="w-4 h-4 text-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate">{t('Izin Pesan')}</div>
                <div className="text-xss text-muted-foreground truncate">{t('Atur DM per colony & filter spam')}</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateSection('activity_privacy')}
            className="flex items-center justify-between p-3 rounded-xl border border-border/80 bg-card hover:bg-muted/40 transition-colors cursor-pointer text-left group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Users className="w-4 h-4 text-success-text shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate">{t('Privasi Aktivitas')}</div>
                <div className="text-xss text-muted-foreground truncate">{t('Atur visibilitas game & voice joining')}</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
          </button>
        </div>
      )}
    </div>
  );
}
