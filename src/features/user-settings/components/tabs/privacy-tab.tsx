import React, { useState, useEffect } from 'react';
import { Shield, Lock, Download, Loader2, ChevronRight, Users, Globe, LockKeyhole } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { isVoiceE2eeEnabled, setVoiceE2eeEnabled } from '@/lib/e2ee';
import { toast } from 'sonner';
import { userSettingsApi, PrivacySettings, DEFAULT_USER_SETTINGS } from '../../api/user-settings-api';
import { profileApi } from '@/features/profile/api/profile-api';

export interface PrivacyTabProps {
  activeSection?: string;
  onNavigateSection?: (section: string) => void;
}

export function PrivacyTab({ onNavigateSection }: PrivacyTabProps) {
  const { t } = useTranslation();
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(() => ({
    ...DEFAULT_USER_SETTINGS.privacy,
    ...(userSettingsApi.getCachedSettings()?.privacy || {}),
  }));
  const [voiceE2eeActive, setVoiceE2eeActive] = useState(() => isVoiceE2eeEnabled());
  const [isExportingData, setIsExportingData] = useState(false);

  useEffect(() => {
    let mounted = true;
    const syncFromSettings = (settings: any) => {
      if (!mounted || !settings?.privacy) return;
      const mergedPrivacy = { ...DEFAULT_USER_SETTINGS.privacy, ...settings.privacy };
      setPrivacySettings(mergedPrivacy);
      const e2ee = mergedPrivacy.voiceE2eeEnabled !== undefined
        ? mergedPrivacy.voiceE2eeEnabled
        : isVoiceE2eeEnabled();
      setVoiceE2eeActive(e2ee);
      setVoiceE2eeEnabled(e2ee);
    };

    userSettingsApi.getSettings().then(syncFromSettings).catch(() => {});

    const onUpdated = (e: any) => {
      if (e?.detail?.privacy) {
        syncFromSettings(e.detail);
      } else {
        syncFromSettings(userSettingsApi.getCachedSettings());
      }
    };
    window.addEventListener('anticeil_user_settings_updated', onUpdated as EventListener);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_user_settings_updated', onUpdated as EventListener);
    };
  }, []);

  const handleExportData = async () => {
    setIsExportingData(true);
    try {
      const { blob, filename } = await userSettingsApi.exportAccountData();
      const objectUrl = URL.createObjectURL(blob);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.href = objectUrl;
      downloadAnchor.download = filename;
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

      toast.success(t('Data pribadi akun Anda berhasil diekspor dan diunduh!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengekspor data akun'));
    } finally {
      setIsExportingData(false);
    }
  };

  const updatePrivacy = (partial: Partial<PrivacySettings>, syncWidgets?: Record<string, boolean>) => {
    const next = { ...privacySettings, ...partial };
    setPrivacySettings(next);
    void userSettingsApi.updateSettings({ privacy: partial as PrivacySettings });
    if (syncWidgets) {
      void profileApi.updateProfile({ widgets: syncWidgets }).catch(() => {});
    }
    toast.success(t('Pengaturan privasi disimpan!'));
  };

  const handleToggleE2ee = (checked: boolean) => {
    setVoiceE2eeActive(checked);
    setVoiceE2eeEnabled(checked);
    setPrivacySettings((prev) => ({ ...prev, voiceE2eeEnabled: checked }));
    void userSettingsApi.updateSettings({
      privacy: { voiceE2eeEnabled: checked } as PrivacySettings,
    });
    if (checked) {
      toast.success(t('Voice & Video E2EE Diaktifkan'), {
        description: t('Panggilan suara, video, dan screen share kini terlindungi dengan protokol DAVE E2EE.'),
      });
    } else {
      toast.info(t('Voice & Video E2EE Dinonaktifkan'));
    }
  };

  return (
    <div className="space-y-10">
      {/* ── 1. HOW ANTICEIL USES MY DATA ── */}
      <div id="privacy-how-we-use" className="space-y-5 scroll-mt-4">
        <h2 className="text-lg font-bold text-foreground pb-1">
          {t('Data & Privacy')}
        </h2>

        <div>
          <h3 className="text-base font-bold text-foreground mb-1">
            {t('How Anticeil Uses My Data')}
          </h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed mb-4">
            {t('Anticeil perlu menyimpan dan memproses sebagian data untuk memberikan layanan dasar, seperti pesan, colony yang kamu ikuti, dan pesan langsung (DM).')}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          <div className="p-4 space-y-1.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Gunakan data untuk membuat Anticeil bekerja')}
            </div>
            <div className="text-[11px] text-muted-foreground leading-relaxed">
              {t('Anticeil perlu menyimpan dan memproses data ini agar dapat memberikan layanan dasar.')}
            </div>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-foreground">
                {t('Gunakan data untuk meningkatkan Anticeil')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t('Izinkan Anticeil menggunakan dan memproses informasi Anda untuk memahami dan meningkatkan layanan.')}
              </div>
            </div>
            <Switch
              checked={privacySettings.useDataForImprovement}
              onCheckedChange={(checked) => updatePrivacy({ useDataForImprovement: checked })}
            />
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-foreground">
                {t('Gunakan data untuk mempersonalisasi Anticeil')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t('Izinkan Anticeil menggunakan informasi seperti siapa yang Anda ajak bicara untuk mempersonalisasi pengalaman.')}
              </div>
            </div>
            <Switch
              checked={privacySettings.useDataForPersonalization}
              onCheckedChange={(checked) => updatePrivacy({ useDataForPersonalization: checked })}
            />
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            {/* Safe DM scan */}
            <div className="flex-1">
              <div className="text-xs font-semibold text-foreground mb-2">
                {t('Safe Direct Messaging')}
              </div>
              <div className="text-[11px] text-muted-foreground leading-relaxed mb-3">
                {t('Otomatis memindai pesan langsung untuk mendeteksi konten eksplisit atau mencurigakan.')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {[
                  { id: 'safe', label: t('Scan Semua Pesan'), desc: t('Direkomendasikan') },
                  { id: 'friends', label: t('Kecuali Teman'), desc: t('Scan non-teman') },
                  { id: 'none', label: t('Jangan Scan'), desc: t('Matikan filter') },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updatePrivacy({ safeDirectMessaging: opt.id as any })}
                    className={cn(
                      'p-2.5 rounded-lg border text-left transition-all cursor-pointer',
                      privacySettings.safeDirectMessaging === opt.id
                        ? 'border-sidebar-primary bg-sidebar-primary/10 text-sidebar-primary font-bold'
                        : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/50',
                    )}
                  >
                    <div className="text-xs">{opt.label}</div>
                    <div className="text-[10px] opacity-75">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Request data */}
          <div className="p-4">
            <div className="text-xs font-semibold text-foreground mb-1">
              {t('Minta data saya')}
            </div>
            <div className="text-[11px] text-muted-foreground mb-3">
              {t('Jika Anda membutuhkan salinan data pribadi dari seluruh riwayat akun Anda, Anda bisa mendapatkannya di sini.')}
            </div>
            <Button
              size="sm"
              variant="tealSecondary"
              disabled={isExportingData}
              className="h-8 text-xs font-semibold cursor-pointer gap-2"
              onClick={handleExportData}
            >
              {isExportingData ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t('Menyiapkan Data...')}
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  {t('Minta Data')}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-border/50" />

      {/* ── 2. PROFILE PRIVACY ── */}
      <div id="privacy-profile" className="space-y-4 scroll-mt-4">
        <div>
          <h3 className="text-base font-bold text-foreground mb-1">
            {t('Profile Privacy')}
          </h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t('Kontrol siapa yang dapat melihat profil Anda — termasuk bio dan akun yang terhubung.')}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          <div className="p-4 space-y-2.5">
            <div>
              <div className="text-xs font-semibold text-foreground">
                {t('Visibilitas Detail Profil')}
              </div>
              <div className="text-[11px] text-muted-foreground">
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
                    onClick={() => updatePrivacy({ profileVisibility: opt.id as any })}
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
                    <div className="text-[10px] opacity-75 font-normal">{opt.desc}</div>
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
              <div className="text-[11px] text-muted-foreground">
                {t('Perlihatkan layanan terhubung seperti GitHub di kartu profil Anda.')}
              </div>
            </div>
            <Switch
              checked={privacySettings.showConnectedAccounts !== false}
              onCheckedChange={(checked) =>
                updatePrivacy({ showConnectedAccounts: checked }, { showConnections: checked })
              }
            />
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Tampilkan Aktivitas Terkini di Profil')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t('Tampilkan status aplikasi atau aktivitas berjalan pada kartu profil Anda.')}
              </div>
            </div>
            <Switch
              checked={privacySettings.showProfileActivity !== false}
              onCheckedChange={(checked) =>
                updatePrivacy({ showProfileActivity: checked }, { showActivity: checked })
              }
            />
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Sembunyikan Email & Nomor Telepon')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t('Pastikan email dan nomor telepon Anda tidak terlihat saat pengguna lain membuka dialog profil Anda.')}
              </div>
            </div>
            <Switch
              checked={Boolean(privacySettings.hideEmailAndPhone)}
              onCheckedChange={(checked) => updatePrivacy({ hideEmailAndPhone: checked })}
            />
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Izinkan DM dari anggota colony')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t('Anggota colony yang sama dapat mengirim pesan langsung ke akun Anda.')}
              </div>
            </div>
            <Switch
              checked={privacySettings.allowDmsFromServerMembers}
              onCheckedChange={(checked) => updatePrivacy({ allowDmsFromServerMembers: checked })}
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
                  <div className="text-[10px] text-muted-foreground truncate">{t('Atur DM per colony & filter spam')}</div>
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
                <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-foreground truncate">{t('Privasi Aktivitas')}</div>
                  <div className="text-[10px] text-muted-foreground truncate">{t('Atur visibilitas game & voice joining')}</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
            </button>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="border-t border-border/50" />

      {/* ── 3. VOICE & VIDEO END-TO-END ENCRYPTION (DAVE PROTOCOL) ── */}
      <div id="privacy-e2e" className="space-y-4 scroll-mt-4">
        <div>
          <h3 className="text-base font-bold text-foreground mb-1">
            {t('Voice End-to-end Encryption')}
          </h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t('Panggilan suara, video, dan Go Live di Anticeil menggunakan enkripsi E2EE penuh (DAVE Protocol), sedangkan pesan teks tidak memakai E2EE demi keamanan moderasi dan pencarian.')}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          <div className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-foreground">
                {t('Aktifkan Enkripsi Suara & Video (DAVE E2EE)')}
              </div>
              <div className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
                {t('Mengamankan audio, video, dan screen share di DM, Group DM, serta Voice Channel dengan enkripsi ujung-ke-ujung dan kode verifikasi peserta.')}
              </div>
            </div>
            <Switch checked={voiceE2eeActive} onCheckedChange={handleToggleE2ee} />
          </div>

          <div className="p-4 space-y-2.5 text-[11px]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-semibold text-foreground">{t('Text Channel (Server)')}</div>
                <div className="text-muted-foreground">
                  {t('Dienkripsi dalam perjalanan (TLS) dan di server (at rest), dapat diakses oleh sistem AutoMod, moderasi colony, & bot.')}
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] px-2 py-0.5 rounded border border-border text-muted-foreground">
                {t('Tanpa E2EE')}
              </span>
            </div>

            <div className="border-t border-border/50 pt-2.5 flex items-start justify-between gap-4">
              <div>
                <div className="font-semibold text-foreground">{t('Direct Message (DM) & Group DM (Teks)')}</div>
                <div className="text-muted-foreground">
                  {t('Disimpan di server tanpa E2EE untuk kebutuhan moderasi, pelaporan penyalahgunaan (Trust & Safety), pencarian riwayat pesan, dan sinkronisasi multi-perangkat.')}
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] px-2 py-0.5 rounded border border-border text-muted-foreground">
                {t('Tanpa E2EE')}
              </span>
            </div>

            <div className="border-t border-border/50 pt-2.5 flex items-start justify-between gap-4">
              <div>
                <div className="font-semibold text-foreground">{t('Voice & Video Call (DM, Group DM, & Voice Channel)')}</div>
                <div className="text-muted-foreground">
                  {t('Enkripsi E2EE penuh untuk audio, kamera, & Go Live stream dengan kode verifikasi keamanan antar peserta.')}
                </div>
              </div>
              <span className={cn(
                'shrink-0 font-mono text-[10px] px-2 py-0.5 rounded border',
                voiceE2eeActive
                  ? 'border-emerald-500/40 text-emerald-500'
                  : 'border-border text-muted-foreground',
              )}>
                {voiceE2eeActive ? 'DAVE E2EE' : t('Nonaktif')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
