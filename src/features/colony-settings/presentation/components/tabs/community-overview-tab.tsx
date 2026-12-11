import { useState } from 'react';
import {
  AlertCircle,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
} from '@/shared/ui/settings-ui';
import { FloatingSaveBar } from '@/shared/ui/floating-save-bar';
import { toast } from 'sonner';
import type { Colony, ColonyChannel, ColonyCommunitySettings } from '@/features/chat/domain/entities/chat-types';
import { CommunityOverviewActivateCard } from '@/features/colony-settings/presentation/components/tabs/community-overview/community-overview-activate-card';
import { CommunityOverviewBanner } from '@/features/colony-settings/presentation/components/tabs/community-overview/community-overview-banner';
import { CommunityOverviewChannelsSection } from '@/features/colony-settings/presentation/components/tabs/community-overview/community-overview-channels-section';
import { CommunityOverviewLanguageDescriptionSection } from '@/features/colony-settings/presentation/components/tabs/community-overview/community-overview-language-description-section';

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
      <CommunityOverviewActivateCard
        onEnable={handleEnableCommunity}
        isSaving={isSaving}
        t={t}
      />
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
        <CommunityOverviewBanner
          onDismiss={() => setIsBannerDismissed(true)}
          onNavigateSection={onNavigateSection}
          t={t}
        />
      )}

      <CommunityOverviewChannelsSection
        channels={channels}
        rulesChannelId={rulesChannelId}
        setRulesChannelId={setRulesChannelId}
        communityUpdatesChannelId={communityUpdatesChannelId}
        setCommunityUpdatesChannelId={setCommunityUpdatesChannelId}
        safetyNotificationsChannelId={safetyNotificationsChannelId}
        setSafetyNotificationsChannelId={setSafetyNotificationsChannelId}
        t={t}
      />

      <div className="border-t border-border/60" />

      <CommunityOverviewLanguageDescriptionSection
        primaryLanguage={primaryLanguage}
        setPrimaryLanguage={setPrimaryLanguage}
        serverDescription={serverDescription}
        setServerDescription={setServerDescription}
        t={t}
      />

      <div className="border-t border-border/60" />

      {/* Section 6: Disable Community */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="space-y-0.5 max-w-md">
          <h3 className="text-xs font-bold text-foreground">
            {t('Disable Community')}
          </h3>
          <p className="text-2xs text-muted-foreground leading-relaxed">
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
