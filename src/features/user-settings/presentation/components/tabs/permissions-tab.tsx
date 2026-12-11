import { useState, useEffect, useCallback } from 'react';
import { Lock } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { userSettingsApi, PermissionsSettings } from '@/features/user-settings/data/datasources/user-settings-api';
import { securityApi, type ActiveTeenRestrictions } from '@/features/user-settings/data/datasources/security-api';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { loadInitialPermissions } from '@/features/user-settings/presentation/components/tabs/permissions/load-initial-permissions';
import { ContentFiltersSection } from '@/features/user-settings/presentation/components/tabs/permissions/content-filters-section';
import { SpamFiltersSection } from '@/features/user-settings/presentation/components/tabs/permissions/spam-filters-section';
import { DirectMessagesSection } from '@/features/user-settings/presentation/components/tabs/permissions/direct-messages-section';
import { FriendRequestsSection } from '@/features/user-settings/presentation/components/tabs/permissions/friend-requests-section';
import { ConnectedGamesSection } from '@/features/user-settings/presentation/components/tabs/permissions/connected-games-section';
import { PermissionsInfoDialog } from '@/features/user-settings/presentation/components/tabs/permissions/permissions-info-dialog';

export interface PermissionsTabProps {
  onNavigateSection?: (section: string) => void;
}

export function PermissionsTab({ onNavigateSection }: PermissionsTabProps) {
  const { t } = useTranslation();
  const [initial] = useState<PermissionsSettings>(loadInitialPermissions);

  const [allowDmsFromServerMembers, setAllowDmsFromServerMembers] = useState(initial.allowDmsFromServerMembers);
  const [allowFriendRequestsFrom, setAllowFriendRequestsFrom] = useState(initial.allowFriendRequestsFrom);

  // Messaging Permissions State (Discord Parity)
  const [contentFilterTab, setContentFilterTab] = useState<'mature' | 'graphic'>(initial.contentFilterTab || 'mature');
  const [contentFilterSettings, setContentFilterSettings] = useState(initial.contentFilterSettings);
  const [allowAgeRestrictedCommands, setAllowAgeRestrictedCommands] = useState(initial.allowAgeRestrictedCommands);
  const [allowAgeRestrictedIos, setAllowAgeRestrictedIos] = useState(initial.allowAgeRestrictedIos);
  const [spamFilterOption, setSpamFilterOption] = useState<'all' | 'non-friends' | 'none'>(initial.spamFilterOption);
  const [enableMessageRequests, setEnableMessageRequests] = useState(initial.enableMessageRequests);
  const [showPersonalizedFriendRequests, setShowPersonalizedFriendRequests] = useState(initial.showPersonalizedFriendRequests);
  const [allowGameDmsAndInvites, setAllowGameDmsAndInvites] = useState(initial.allowGameDmsAndInvites);
  const [gameDmsVisibility, setGameDmsVisibility] = useState<'all' | 'game-players' | 'none'>(initial.gameDmsVisibility);
  const [colonyDmOverrides, setColonyDmOverrides] = useState<Record<string, boolean>>(initial.colonyDmOverrides || {});
  const [joinedColonies, setJoinedColonies] = useState<Colony[]>([]);
  const [selectedColonyScope, setSelectedColonyScope] = useState<string>('all');
  const [infoModalType, setInfoModalType] = useState<'content-filter' | 'message-requests' | null>(null);
  const [familyRestrictions, setFamilyRestrictions] = useState<ActiveTeenRestrictions | null>(null);

  const loadPermissionsAndSafeguards = useCallback(() => {
    userSettingsApi.getSettings().then((s) => {
      if (s?.permissions) {
        const p = s.permissions;
        if (p.allowDmsFromServerMembers !== undefined) setAllowDmsFromServerMembers(p.allowDmsFromServerMembers);
        if (p.colonyDmOverrides) setColonyDmOverrides(p.colonyDmOverrides);
        if (p.allowFriendRequestsFrom) setAllowFriendRequestsFrom(p.allowFriendRequestsFrom);
        if (p.contentFilterTab) setContentFilterTab(p.contentFilterTab);
        if (p.contentFilterSettings) setContentFilterSettings(p.contentFilterSettings);
        if (p.allowAgeRestrictedCommands !== undefined) setAllowAgeRestrictedCommands(p.allowAgeRestrictedCommands);
        if (p.allowAgeRestrictedIos !== undefined) setAllowAgeRestrictedIos(p.allowAgeRestrictedIos);
        if (p.spamFilterOption) setSpamFilterOption(p.spamFilterOption);
        if (p.enableMessageRequests !== undefined) setEnableMessageRequests(p.enableMessageRequests);
        if (p.showPersonalizedFriendRequests !== undefined) setShowPersonalizedFriendRequests(p.showPersonalizedFriendRequests);
        if (p.allowGameDmsAndInvites !== undefined) setAllowGameDmsAndInvites(p.allowGameDmsAndInvites);
        if (p.gameDmsVisibility) setGameDmsVisibility(p.gameDmsVisibility);
      }
    });
    securityApi
      .getFamilyState()
      .then((fam) => setFamilyRestrictions(fam.activeRestrictions || null))
      .catch(() => {});
    coloniesApi
      .getColonies()
      .then((list) => {
        if (Array.isArray(list)) {
          setJoinedColonies(list.filter((c) => c.id && c.id !== 'anticeil'));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadPermissionsAndSafeguards();
    window.addEventListener('anticeil_family_updated', loadPermissionsAndSafeguards);
    return () => window.removeEventListener('anticeil_family_updated', loadPermissionsAndSafeguards);
  }, [loadPermissionsAndSafeguards]);

  const sg = familyRestrictions?.isSupervised ? familyRestrictions.enforcedSafeguards : null;
  const isMatureSoftLocked = Boolean(sg?.lockSensitiveFilters || sg?.blockMatureMedia);
  const isMatureHardBlocked = Boolean(sg?.blockMatureMedia);
  const isGraphicSoftLocked = Boolean(sg?.lockSensitiveFilters || sg?.blockGraphicMedia);
  const isGraphicHardBlocked = Boolean(sg?.blockGraphicMedia);
  const isCurrentFilterSoftLocked = contentFilterTab === 'mature' ? isMatureSoftLocked : isGraphicSoftLocked;
  const isCurrentFilterHardBlocked = contentFilterTab === 'mature' ? isMatureHardBlocked : isGraphicHardBlocked;
  const isAgeRestrictedLocked = Boolean(sg?.blockAgeRestrictedCommands);
  const isDmsLocked = Boolean(sg?.restrictDmsToFriendsOnly);
  const isFriendReqLocked = Boolean(sg?.restrictFriendRequests);
  const hasAnyGuardianLock =
    isMatureSoftLocked || isGraphicSoftLocked || isAgeRestrictedLocked || isDmsLocked || isFriendReqLocked;

  const renderGuardianLockBadge = (locked: boolean) =>
    locked ? (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-warning/15 text-warning-text text-xss font-semibold shrink-0">
        <Lock className="w-2.5 h-2.5" />
        {t('Dikunci Wali')}
      </span>
    ) : null;

  const persistPermissions = (partial: Partial<PermissionsSettings>) => {
    userSettingsApi.updateSettings({
      permissions: partial as any,
    });
  };
  return (
    <div className="space-y-8">
      {hasAnyGuardianLock && (
        <div className="rounded-xl border border-warning/30 bg-warning/5 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-warning-text shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-foreground">
                {t('Beberapa pengaturan dilindungi oleh Kontrol Wali Family Center')}
              </div>
              <p className="text-2xs text-muted-foreground leading-relaxed">
                {t('Wali terhubung Anda mengaktifkan pembatasan keamanan akun. Opsi bertanda terkunci tidak dapat dilemahkan.')}
              </p>
            </div>
          </div>
          {onNavigateSection && (
            <button
              type="button"
              onClick={() => onNavigateSection('account-family')}
              className="text-xs font-semibold text-warning-text hover:underline shrink-0 text-left sm:text-right cursor-pointer"
            >
              {t('Lihat Family Center')} →
            </button>
          )}
        </div>
      )}

      <ContentFiltersSection
        contentFilterTab={contentFilterTab}
        setContentFilterTab={setContentFilterTab}
        contentFilterSettings={contentFilterSettings}
        setContentFilterSettings={setContentFilterSettings}
        persistPermissions={persistPermissions}
        renderGuardianLockBadge={renderGuardianLockBadge}
        isCurrentFilterSoftLocked={isCurrentFilterSoftLocked}
        isCurrentFilterHardBlocked={isCurrentFilterHardBlocked}
        isAgeRestrictedLocked={isAgeRestrictedLocked}
        allowAgeRestrictedCommands={allowAgeRestrictedCommands}
        setAllowAgeRestrictedCommands={setAllowAgeRestrictedCommands}
        allowAgeRestrictedIos={allowAgeRestrictedIos}
        setAllowAgeRestrictedIos={setAllowAgeRestrictedIos}
        onNavigateSection={onNavigateSection}
        setInfoModalType={setInfoModalType}
      />

      <div className="border-t border-border/50" />

      <SpamFiltersSection
        spamFilterOption={spamFilterOption}
        setSpamFilterOption={setSpamFilterOption}
        isDmsLocked={isDmsLocked}
        persistPermissions={persistPermissions}
        renderGuardianLockBadge={renderGuardianLockBadge}
      />

      <div className="border-t border-border/50" />

      <DirectMessagesSection
        allowDmsFromServerMembers={allowDmsFromServerMembers}
        setAllowDmsFromServerMembers={setAllowDmsFromServerMembers}
        colonyDmOverrides={colonyDmOverrides}
        setColonyDmOverrides={setColonyDmOverrides}
        joinedColonies={joinedColonies}
        selectedColonyScope={selectedColonyScope}
        setSelectedColonyScope={setSelectedColonyScope}
        isDmsLocked={isDmsLocked}
        enableMessageRequests={enableMessageRequests}
        setEnableMessageRequests={setEnableMessageRequests}
        persistPermissions={persistPermissions}
        renderGuardianLockBadge={renderGuardianLockBadge}
        setInfoModalType={setInfoModalType}
      />

      <div className="border-t border-border/50" />

      <FriendRequestsSection
        allowFriendRequestsFrom={allowFriendRequestsFrom}
        setAllowFriendRequestsFrom={setAllowFriendRequestsFrom}
        isFriendReqLocked={isFriendReqLocked}
        showPersonalizedFriendRequests={showPersonalizedFriendRequests}
        setShowPersonalizedFriendRequests={setShowPersonalizedFriendRequests}
        persistPermissions={persistPermissions}
        renderGuardianLockBadge={renderGuardianLockBadge}
      />

      <div className="border-t border-border/50" />

      <ConnectedGamesSection
        allowGameDmsAndInvites={allowGameDmsAndInvites}
        setAllowGameDmsAndInvites={setAllowGameDmsAndInvites}
        gameDmsVisibility={gameDmsVisibility}
        setGameDmsVisibility={setGameDmsVisibility}
        persistPermissions={persistPermissions}
        onNavigateSection={onNavigateSection}
      />

      <PermissionsInfoDialog
        infoModalType={infoModalType}
        setInfoModalType={setInfoModalType}
      />
    </div>
  );
}
