import React, { useState } from 'react';
import {
  Globe,
  X,
  Sparkles,
  LineChart,
  AlertCircle,
  Shield,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsCard,
  SettingsButton,
  SettingsSelectTrigger,
  SettingsSelectContent,
  SettingsTextarea,
} from '@/components/ui/settings-ui';
import { FloatingSaveBar } from '@/components/ui/floating-save-bar';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import type { Colony, ColonyChannel, ColonyCommunitySettings } from '@/chat/chat-types';

interface CommunityOverviewTabProps {
  activeColony: Colony;
  channels?: ColonyChannel[];
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onNavigateSection?: (section: string) => void;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function CommunityOverviewTab({
  activeColony,
  channels = [],
  onUpdateColony,
  onNavigateSection,
  onClose,
  t,
}: CommunityOverviewTabProps) {
  const comm = activeColony.communitySettings || {};

  const [isBannerDismissed, setIsBannerDismissed] = useState(false);
  const [rulesChannelId, setRulesChannelId] = useState(
    comm.rulesChannelId || channels.find((c) => c.name.includes('rule'))?.id || channels[0]?.id || ''
  );
  const [communityUpdatesChannelId, setCommunityUpdatesChannelId] = useState(
    comm.communityUpdatesChannelId || 'none'
  );
  const [safetyNotificationsChannelId, setSafetyNotificationsChannelId] = useState(
    comm.safetyNotificationsChannelId || 'none'
  );
  const [primaryLanguage, setPrimaryLanguage] = useState(
    comm.primaryLanguage || 'English'
  );
  const [serverDescription, setServerDescription] = useState(
    comm.description || activeColony.description || ''
  );
  const [isSaving, setIsSaving] = useState(false);

  const isDirty =
    rulesChannelId !== (comm.rulesChannelId || channels.find((c) => c.name.includes('rule'))?.id || channels[0]?.id || '') ||
    communityUpdatesChannelId !== (comm.communityUpdatesChannelId || 'none') ||
    safetyNotificationsChannelId !== (comm.safetyNotificationsChannelId || 'none') ||
    primaryLanguage !== (comm.primaryLanguage || 'English') ||
    serverDescription !== (comm.description || activeColony.description || '');

  const handleReset = () => {
    setRulesChannelId(comm.rulesChannelId || channels.find((c) => c.name.includes('rule'))?.id || channels[0]?.id || '');
    setCommunityUpdatesChannelId(comm.communityUpdatesChannelId || 'none');
    setSafetyNotificationsChannelId(comm.safetyNotificationsChannelId || 'none');
    setPrimaryLanguage(comm.primaryLanguage || 'English');
    setServerDescription(comm.description || activeColony.description || '');
  };

  const handleEnableCommunity = async () => {
    setIsSaving(true);
    try {
      await onUpdateColony(activeColony.id, {
        communitySettings: {
          ...comm,
          enabled: true,
          rulesChannelId,
          primaryLanguage,
          description: serverDescription,
        },
      });
      toast.success(t('Community Mode berhasil diaktifkan! 🌐'));
    } catch {
      toast.error(t('Gagal mengaktifkan Community Mode'));
    } finally {
      setIsSaving(false);
    }
  };

  if (!comm.enabled) {
    return (
      <div className="space-y-6">
        <SettingsCard tone="primary" padding="lg" className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl border border-primary/50 bg-transparent flex items-center justify-center text-primary shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                {t('Aktifkan Community Mode')}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t('Ubah Colony biasa ini menjadi Community Colony dengan fitur lengkap untuk komunitas publik.')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <SettingsCard padding="sm" className="space-y-1">
              <Sparkles className="w-4 h-4 text-primary" />
              <div className="text-xs font-semibold text-foreground">{t('Onboarding & Rules')}</div>
              <p className="text-[11px] text-muted-foreground">{t('Sambut anggota baru dengan alur aturan dan pilihan channel otomatis.')}</p>
            </SettingsCard>
            <SettingsCard padding="sm" className="space-y-1">
              <LineChart className="w-4 h-4 text-success" />
              <div className="text-xs font-semibold text-foreground">{t('Colony Insights')}</div>
              <p className="text-[11px] text-muted-foreground">{t('Pantau pertumbuhan anggota, retensi, dan aktivitas harian.')}</p>
            </SettingsCard>
            <SettingsCard padding="sm" className="space-y-1">
              <Shield className="w-4 h-4 text-warning" />
              <div className="text-xs font-semibold text-foreground">{t('Safety Setup')}</div>
              <p className="text-[11px] text-muted-foreground">{t('Perlindungan moderasi dan screening anggota untuk komunitas besar.')}</p>
            </SettingsCard>
          </div>

          <div className="pt-2">
            <SettingsButton
              variant="primary"
              size="default"
              onClick={handleEnableCommunity}
              disabled={isSaving}
              className="px-5"
            >
              {isSaving ? t('Mengaktifkan...') : t('Aktifkan Community Mode')}
            </SettingsButton>
          </div>
        </SettingsCard>
      </div>
    );
  }

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const updated: ColonyCommunitySettings = {
        enabled: true,
        rulesChannelId,
        communityUpdatesChannelId,
        safetyNotificationsChannelId,
        primaryLanguage,
        description: serverDescription,
      };
      await onUpdateColony(activeColony.id, {
        communitySettings: updated,
        description: serverDescription,
      });
      toast.success(t('Pengaturan Community berhasil disimpan! 🌐'));
    } catch {
      toast.error(t('Gagal menyimpan pengaturan komunitas'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDisableCommunity = async () => {
    try {
      await onUpdateColony(activeColony.id, {
        communitySettings: { enabled: false },
      });
      toast.info(t('Fitur Colony Komunitas dinonaktifkan.'));
    } catch {
      toast.error(t('Gagal menonaktifkan fitur komunitas'));
    }
  };

  return (
    <div className="space-y-8 w-full">
      <SettingsPageHeader title={t('Community Settings')} />

      {/* Banner Card */}
      {!isBannerDismissed && (
        <SettingsCard padding="lg" className="relative space-y-4">
          <button
            type="button"
            onClick={() => setIsBannerDismissed(true)}
            className="absolute top-4 right-4 text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="space-y-1.5 pr-8">
            <h3 className="text-sm font-bold text-foreground">
              {t('Your colony is now a Community Colony!')}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t(
                'You now have access to additional tools that can help you moderate, run, and grow your colony. Check out some of them to get started!'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <SettingsButton
              variant="primary"
              onClick={() => onNavigateSection?.('onboarding')}
            >
              {t('Set up Onboarding')}
            </SettingsButton>
            <SettingsButton
              variant="outline"
              onClick={() => {
                onNavigateSection?.('access');
                toast.info(t('Buka tab Access untuk mengaktifkan status Discoverable.'));
              }}
            >
              {t('Apply for Discovery')}
            </SettingsButton>
            <SettingsButton
              variant="outline"
              onClick={() => onNavigateSection?.('server-insights')}
            >
              {t('Check Colony Insights')}
            </SettingsButton>
          </div>
        </SettingsCard>
      )}

      {/* Section 1: Rules or guidelines channel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Rules or guidelines channel')}
          </h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t(
              'Please select the channel that hosts your rules. This channel will by default start from the top and will feature a special header.'
            )}
          </p>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <Select value={rulesChannelId} onValueChange={setRulesChannelId}>
            <SettingsSelectTrigger>
              <SelectValue placeholder={t('Pilih Channel Rules')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              {channels.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-xs">
                  #{c.name}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t border-border/60" />

      {/* Section 2: Community Updates Channel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Community Updates Channel')}
          </h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t(
              'This is the channel where Anticeil will send relevant updates for Community admins and moderators. As some info might be sensitive, we recommend selecting a role-restricted channel.'
            )}
          </p>
          <span className="text-[10px] text-muted-foreground/80 block mt-1">
            {t("Optional. Without a moderator channel, raid alerts and lockdown notices won't be delivered.")}
          </span>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <Select
            value={communityUpdatesChannelId}
            onValueChange={setCommunityUpdatesChannelId}
          >
            <SettingsSelectTrigger>
              <SelectValue placeholder={t('None')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              <SelectItem value="none" className="text-xs">
                {t('None')}
              </SelectItem>
              {channels.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-xs">
                  #{c.name}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t border-border/60" />

      {/* Section 3: Safety Notifications Channel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Safety Notifications Channel')}
          </h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t(
              'This is the channel where Anticeil will send you important safety updates about your colony. As some info might be sensitive, we recommend selecting a role-restricted channel.'
            )}
          </p>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <Select
            value={safetyNotificationsChannelId}
            onValueChange={setSafetyNotificationsChannelId}
          >
            <SettingsSelectTrigger>
              <SelectValue placeholder={t('Select...')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              <SelectItem value="none" className="text-xs">
                {t('Select...')}
              </SelectItem>
              {channels.map((c) => (
                <SelectItem key={c.id} value={c.id} className="text-xs">
                  #{c.name}
                </SelectItem>
              ))}
            </SettingsSelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t border-border/60" />

      {/* Section 4: Colony Primary Language */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Colony Primary Language')}
          </h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t('This helps Anticeil customize features for you and your members.')}
          </p>
        </div>

        <div className="w-full sm:w-56 shrink-0">
          <Select value={primaryLanguage} onValueChange={setPrimaryLanguage}>
            <SettingsSelectTrigger>
              <SelectValue placeholder={t('English')} />
            </SettingsSelectTrigger>
            <SettingsSelectContent>
              <SelectItem value="English" className="text-xs">
                {t('English')}
              </SelectItem>
              <SelectItem value="Indonesian" className="text-xs">
                {t('Indonesian (Bahasa Indonesia)')}
              </SelectItem>
              <SelectItem value="Japanese" className="text-xs">
                {t('Japanese (日本語)')}
              </SelectItem>
              <SelectItem value="Spanish" className="text-xs">
                {t('Spanish (Español)')}
              </SelectItem>
              <SelectItem value="French" className="text-xs">
                {t('French (Français)')}
              </SelectItem>
            </SettingsSelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t border-border/60" />

      {/* Section 5: Colony Description */}
      <div className="space-y-2">
        <div className="space-y-0.5">
          <h3 className="text-xs font-bold text-foreground">
            {t('Colony Description')}
          </h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t(
              "Describe your community. This description will be displayed in external embeds of this colony's invite link."
            )}
          </p>
        </div>
        <SettingsTextarea
          value={serverDescription}
          onChange={(e) => setServerDescription(e.target.value)}
          placeholder={t('Tell the world a bit about this colony.')}
          rows={3}
        />
      </div>

      <div className="border-t border-border/60" />

      {/* Section 6: Disable Community */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Disable Community')}
          </h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            {t(
              'This will remove specific features for Community Colonies, like Colony Discovery and Colony Insights.'
            )}
          </p>
        </div>

        <SettingsButton
          variant="destructive"
          size="default"
          onClick={handleDisableCommunity}
          className="shrink-0"
        >
          {t('Disable Community')}
        </SettingsButton>
      </div>

      {/* Floating Save Changes Bar when dirty */}
      <FloatingSaveBar
        open={isDirty}
        message={t('Careful — you have unsaved changes!')}
        icon={<AlertCircle className="w-4 h-4 text-warning shrink-0" />}
        onReset={handleReset}
        onSave={handleSave}
        saveLabel={t('Save Changes')}
        saveVariant="emerald"
        isSaving={isSaving}
      />
    </div>
  );
}
