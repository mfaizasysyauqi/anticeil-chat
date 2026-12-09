import React, { useState, useEffect, useCallback } from 'react';
import { ShieldAlert, Check, ExternalLink, Globe, ChevronRight, Gamepad2, Link2, Eye, EyeOff, Ban, Palette, Lock, RotateCcw } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SmallDialog } from '@/components/ui/small-dialog';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { userSettingsApi, PermissionsSettings, DEFAULT_PERMISSIONS_SETTINGS } from '../../api/user-settings-api';
import { securityApi, type ActiveTeenRestrictions } from '../../api/security-api';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import type { Colony } from '@/chat/chat-types';

export interface PermissionsTabProps {
  onNavigateSection?: (section: string) => void;
}

function loadInitialPermissions(): PermissionsSettings {
  try {
    const raw = localStorage.getItem('anticeil_user_settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.permissions) {
        return {
          ...DEFAULT_PERMISSIONS_SETTINGS,
          ...parsed.permissions,
          contentFilterSettings: {
            ...DEFAULT_PERMISSIONS_SETTINGS.contentFilterSettings,
            ...(parsed.permissions.contentFilterSettings || {}),
          },
          allowFriendRequestsFrom: {
            ...DEFAULT_PERMISSIONS_SETTINGS.allowFriendRequestsFrom,
            ...(parsed.permissions.allowFriendRequestsFrom || {}),
          },
        };
      }
    }
  } catch {}
  return DEFAULT_PERMISSIONS_SETTINGS;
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
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-warning/15 text-warning-text text-[10px] font-semibold shrink-0">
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
              <p className="text-[11px] text-muted-foreground leading-relaxed">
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
      {/* ── 1. CONTENT FILTERS ── */}
      <div id="permissions-content-filters" className="space-y-4 scroll-mt-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Content Filters')}
          </h2>
          <div className="mt-3 space-y-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('Sensitive content filters')}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("Choose how you want to see image-based media detected by Anticeil's sensitive content filters.")}{' '}
              <button
                type="button"
                onClick={() => setInfoModalType('content-filter')}
                className="text-primary hover:underline font-medium inline cursor-pointer"
              >
                {t('Learn more')}
              </button>
            </p>
          </div>
        </div>

        {/* Two-part layout: Left tabs (Mature Sexual Media / Graphic Media), Right filter controls */}
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs flex flex-col md:flex-row">
          <div className="w-full md:w-56 p-2 bg-muted/20 border-b md:border-b-0 md:border-r border-border/70 flex md:flex-col gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setContentFilterTab('mature');
                persistPermissions({ contentFilterTab: 'mature' });
              }}
              className={cn(
                'relative w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between',
                contentFilterTab === 'mature'
                  ? 'bg-primary/10 text-primary font-bold'
                  : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
              )}
            >
              {contentFilterTab === 'mature' && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-primary rounded-r" />
              )}
              <span>{t('Mature Sexual Media')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setContentFilterTab('graphic');
                persistPermissions({ contentFilterTab: 'graphic' });
              }}
              className={cn(
                'relative w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between',
                contentFilterTab === 'graphic'
                  ? 'bg-primary/10 text-primary font-bold'
                  : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
              )}
            >
              {contentFilterTab === 'graphic' && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-primary rounded-r" />
              )}
              <span>{t('Graphic Media')}</span>
            </button>
          </div>

          <div className="flex-1 p-4 space-y-3.5 bg-card">
            {[
              {
                key: 'friends' as const,
                label: t('Direct messages from friends'),
              },
              {
                key: 'others' as const,
                label: t('Direct messages from others'),
              },
              {
                key: 'server' as const,
                label: t('Messages in colony channels'),
              },
            ].map((target) => {
              const rawVal = contentFilterSettings[contentFilterTab][target.key];
              const currentVal = isCurrentFilterHardBlocked
                ? 'block'
                : isCurrentFilterSoftLocked && rawVal === 'show'
                  ? 'blur'
                  : rawVal;
              return (
                <div
                  key={target.key}
                  className="flex items-center justify-between gap-4 py-1"
                >
                  <span className="text-xs font-medium text-foreground flex items-center gap-2 flex-wrap">
                    <span>{target.label}</span>
                    {renderGuardianLockBadge(isCurrentFilterSoftLocked)}
                  </span>
                  <div className="w-32 shrink-0">
                    <Select
                      value={currentVal}
                      disabled={isCurrentFilterHardBlocked}
                      onValueChange={(val: any) => {
                        if (isCurrentFilterHardBlocked) return;
                        if (isCurrentFilterSoftLocked && val === 'show') {
                          toast.error(t('Wali Family Center mengunci filter ini minimal pada Blur.'));
                          return;
                        }
                        setContentFilterSettings((prev) => {
                          const updated = {
                            ...prev,
                            [contentFilterTab]: {
                              ...prev[contentFilterTab],
                              [target.key]: val,
                            },
                          };
                          persistPermissions({ contentFilterSettings: updated });
                          return updated;
                        });
                      }}
                    >
                      <SelectTrigger size="sm" className="h-8 text-xs font-semibold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="show" disabled={isCurrentFilterSoftLocked}>
                          <span className="flex items-center gap-1.5">
                            <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                            <span>{t('Show')}</span>
                          </span>
                        </SelectItem>
                        <SelectItem value="blur">
                          <span className="flex items-center gap-1.5">
                            <EyeOff className="w-3.5 h-3.5 text-warning-text" />
                            <span>{t('Blur')}</span>
                          </span>
                        </SelectItem>
                        <SelectItem value="block">
                          <span className="flex items-center gap-1.5">
                            <Ban className="w-3.5 h-3.5 text-destructive-text" />
                            <span>{t('Block')}</span>
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Explanatory note below filter card */}
        <p className="text-[11px] text-muted-foreground leading-relaxed px-1">
          {contentFilterTab === 'mature'
            ? t('Helps detect image-based media that may contain sexually explicit or suggestive material involving adults.')
            : t('Helps detect image-based media that may contain gore, intense violence, or disturbing visual content.')}
        </p>

        {/* Age restricted toggles */}
        <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                <span>{t('Allow access to age-restricted commands from apps in DMs')}</span>
                {renderGuardianLockBadge(isAgeRestrictedLocked)}
              </div>
              <div className="text-[11px] text-muted-foreground leading-relaxed">
                {t('Allows people 18+ to access commands marked as age-restricted in DMs. Applies to all apps.')}
              </div>
            </div>
            <Switch
              checked={isAgeRestrictedLocked ? false : allowAgeRestrictedCommands}
              disabled={isAgeRestrictedLocked}
              onCheckedChange={(val) => {
                if (isAgeRestrictedLocked) return;
                setAllowAgeRestrictedCommands(val);
                persistPermissions({ allowAgeRestrictedCommands: val });
              }}
            />
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                <span>{t('Allow access to age-restricted colonies on iOS')}</span>
                {renderGuardianLockBadge(isAgeRestrictedLocked)}
              </div>
              <div className="text-[11px] text-muted-foreground leading-relaxed">
                {t('Access age-restricted colonies (18+) on iOS devices, after joining them on desktop.')}
              </div>
            </div>
            <Switch
              checked={isAgeRestrictedLocked ? false : allowAgeRestrictedIos}
              disabled={isAgeRestrictedLocked}
              onCheckedChange={(val) => {
                if (isAgeRestrictedLocked) return;
                setAllowAgeRestrictedIos(val);
                persistPermissions({ allowAgeRestrictedIos: val });
              }}
            />
          </div>
        </div>

        {/* Related Settings card */}
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {t('Related Settings')}
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection?.('appearance')}
            className="w-full p-3.5 rounded-xl border border-border bg-card/60 hover:bg-card hover:border-primary/40 flex items-center justify-between text-left transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted text-foreground group-hover:text-primary transition-colors">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Appearance')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Show/hide media in chat, spoiler content')}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
          </button>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-border/50" />

      {/* ── 2. SPAM FILTERS ── */}
      <div id="permissions-spam-filters" className="space-y-4 scroll-mt-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Spam Filters')}
          </h2>
          <div className="mt-2 space-y-0.5">
            <h3 className="text-xs font-semibold text-foreground">
              {t('Automatically filter suspected spam messages')}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t('Anticeil can filter out some messages that contain spam. These messages go to your Spam inbox.')}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          {[
            {
              id: 'all' as const,
              label: t('Filter all spam'),
            },
            {
              id: 'non-friends' as const,
              label: t('Filter messages from non-friends (Recommended)'),
            },
            {
              id: 'none' as const,
              label: t("Don't filter spam"),
            },
          ].map((opt) => {
            const effectiveSpamOption = isDmsLocked ? 'non-friends' : spamFilterOption;
            const isSelected = effectiveSpamOption === opt.id;
            const isDisabledOption = isDmsLocked && opt.id !== 'non-friends';
            return (
              <button
                key={opt.id}
                type="button"
                disabled={isDisabledOption}
                onClick={() => {
                  if (isDisabledOption) return;
                  setSpamFilterOption(opt.id);
                  persistPermissions({ spamFilterOption: opt.id });
                }}
                className={cn(
                  'w-full p-4 flex items-center justify-between gap-3 text-left transition-colors',
                  isDisabledOption ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                  isSelected ? 'bg-primary/5' : !isDisabledOption ? 'hover:bg-muted/40' : ''
                )}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/40'
                    )}
                  >
                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-background" />}
                  </div>
                  <span className={cn('text-xs', isSelected ? 'font-bold text-foreground' : 'text-foreground/90 font-medium')}>
                    {opt.label}
                  </span>
                </div>
                {opt.id === 'non-friends' && renderGuardianLockBadge(isDmsLocked)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-border/50" />

      {/* ── 3. DIRECT MESSAGE (DM) PERMISSIONS ── */}
      <div id="permissions-direct-messages" className="space-y-4 scroll-mt-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-foreground">
            {t('Direct Message (DM) Permissions')}
          </h2>

          {/* Real Colony / Server Scope Selector */}
          <Select value={selectedColonyScope} onValueChange={setSelectedColonyScope}>
            <SelectTrigger className="w-fit min-w-[200px] h-8 text-xs font-semibold bg-card border-border gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
                <SelectValue placeholder={t('All colonies / colonies')} />
              </div>
            </SelectTrigger>
            <SelectContent align="end" className="w-64">
              <SelectItem value="all" className="text-xs font-semibold">
                {t('Semua Colony (Default)')}
              </SelectItem>
              {joinedColonies.map((col) => {
                const hasOverride = colonyDmOverrides[col.id] !== undefined;
                const effectiveAllowed = colonyDmOverrides[col.id] ?? allowDmsFromServerMembers;
                return (
                  <SelectItem key={col.id} value={col.id} className="text-xs">
                    <span className="flex items-center justify-between gap-2 w-full">
                      <span className="truncate max-w-[140px]">{col.name}</span>
                      {hasOverride && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/15 text-primary font-semibold">
                          {effectiveAllowed ? t('Aktif') : t('Diblokir')}
                        </span>
                      )}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          {(() => {
            const selectedColony =
              selectedColonyScope !== 'all'
                ? joinedColonies.find((c) => c.id === selectedColonyScope) || null
                : null;
            const hasPerColonyOverride =
              selectedColony !== null && colonyDmOverrides[selectedColony.id] !== undefined;
            const currentDmChecked = isDmsLocked
              ? false
              : selectedColony
                ? (colonyDmOverrides[selectedColony.id] ?? allowDmsFromServerMembers)
                : allowDmsFromServerMembers;

            return (
              <div className="p-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                    <span>
                      {selectedColony
                        ? `${t('Direct Messages')} • ${selectedColony.name}`
                        : t('Direct Messages')}
                    </span>
                    {hasPerColonyOverride && !isDmsLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = { ...colonyDmOverrides };
                          delete next[selectedColony.id];
                          setColonyDmOverrides(next);
                          persistPermissions({ colonyDmOverrides: next });
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-muted hover:bg-muted/80 text-[10px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        title={t('Kembalikan ke pengaturan default global')}
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>{t('Reset ke default')}</span>
                      </button>
                    )}
                    {renderGuardianLockBadge(isDmsLocked)}
                  </div>
                  <div className="text-[11px] text-muted-foreground leading-relaxed">
                    {selectedColony
                      ? t('Izinkan anggota colony {{name}} mengirimi Anda pesan langsung (DM).', {
                          name: selectedColony.name,
                        })
                      : t('Allow DMs from other colony members')}
                  </div>
                </div>
                <Switch
                  checked={currentDmChecked}
                  disabled={isDmsLocked}
                  onCheckedChange={(val) => {
                    if (isDmsLocked) return;
                    if (selectedColony) {
                      const next = { ...colonyDmOverrides, [selectedColony.id]: val };
                      setColonyDmOverrides(next);
                      persistPermissions({ colonyDmOverrides: next });
                    } else {
                      setAllowDmsFromServerMembers(val);
                      persistPermissions({ allowDmsFromServerMembers: val });
                    }
                  }}
                />
              </div>
            );
          })()}

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Message requests')}
              </div>
              <div className="text-[11px] text-muted-foreground leading-relaxed">
                {t('Filter messages from colony members you may not know.')}{' '}
                <button
                  type="button"
                  onClick={() => setInfoModalType('message-requests')}
                  className="text-primary hover:underline font-medium inline cursor-pointer"
                >
                  {t('Learn more')}
                </button>
              </div>
            </div>
            <Switch
              checked={enableMessageRequests}
              onCheckedChange={(val) => {
                setEnableMessageRequests(val);
                persistPermissions({ enableMessageRequests: val });
              }}
            />
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-border/50" />

      {/* ── 4. FRIEND REQUEST PERMISSIONS ── */}
      <div id="permissions-friend-requests" className="space-y-4 scroll-mt-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Friend Request Permissions')}
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed mt-1">
            {t('Control who can send you friend requests and how they appear.')}
          </p>
        </div>

        <div className="space-y-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {t('Allow Friend Requests from...')}
          </div>

          <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
            {[
              {
                key: 'everyone' as const,
                label: t('Everyone'),
                desc: null,
              },
              {
                key: 'friendsOfFriends' as const,
                label: t('Friend of friends'),
                desc: null,
              },
              {
                key: 'serverMembers' as const,
                label: t('Colony members'),
                desc: t('Colony members can only send you friend requests from colonies where you also allow Direct Messages.'),
              },
            ].map((item) => {
              const lockedEveryone = item.key === 'everyone' && isFriendReqLocked;
              return (
              <div key={item.key} className="p-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                    <span>{item.label}</span>
                    {renderGuardianLockBadge(lockedEveryone)}
                  </div>
                  {item.desc && (
                    <div className="text-[11px] text-muted-foreground leading-relaxed">
                      {item.desc}
                    </div>
                  )}
                </div>
                <Switch
                  checked={lockedEveryone ? false : (allowFriendRequestsFrom as any)[item.key]}
                  disabled={lockedEveryone}
                  onCheckedChange={(val) => {
                    if (lockedEveryone) return;
                    setAllowFriendRequestsFrom((prev) => {
                      const updated = { ...prev, [item.key]: val };
                      persistPermissions({ allowFriendRequestsFrom: updated });
                      return updated;
                    });
                  }}
                />
              </div>
              );
            })}
          </div>
        </div>

        {/* Show personalized messages */}
        <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-4 shadow-xs">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Show personalized messages')}
            </div>
            <div className="text-[11px] text-muted-foreground leading-relaxed">
              {t('Show personalized messages on incoming friend requests. If you accept, the message will still appear in your DMs.')}
            </div>
          </div>
          <Switch
            checked={showPersonalizedFriendRequests}
            onCheckedChange={(val) => {
              setShowPersonalizedFriendRequests(val);
              persistPermissions({ showPersonalizedFriendRequests: val });
            }}
          />
        </div>
      </div>

      {/* Divider */}
      <div className="border-t border-border/50" />

      {/* ── 5. MESSAGING IN CONNECTED GAMES ── */}
      <div id="permissions-connected-games" className="space-y-4 scroll-mt-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              {t('Messaging in Connected Games')}
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed mt-1">
              {t('These are settings for external apps and games that use Anticeil to power their social experiences.')}
            </p>
          </div>
          {/* Game badge icon */}
          <div className="size-11 rounded-2xl bg-linear-to-br from-accent-indigo/20 via-accent-purple/20 to-accent-pink/20 border border-primary/30 flex items-center justify-center text-primary shadow-xs shrink-0">
            <Gamepad2 className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-4 shadow-xs">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Allow friends from games to send direct messages and invites')}
            </div>
            <div className="text-[11px] text-muted-foreground leading-relaxed">
              {t("Let friends from connected games send DMs and invite me to play games, even when the game we play isn't open.")}
            </div>
          </div>
          <Switch
            checked={allowGameDmsAndInvites}
            onCheckedChange={(val) => {
              setAllowGameDmsAndInvites(val);
              persistPermissions({ allowGameDmsAndInvites: val });
            }}
          />
        </div>

        {/* Show Direct Messages in games */}
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
          <div className="p-4 border-b border-border/60">
            <div className="text-xs font-semibold text-foreground">
              {t('Show Direct Messages in games')}
            </div>
            <div className="text-[11px] text-muted-foreground leading-relaxed mt-0.5">
              {t('Read and respond to DMs directly from game chats.')}
            </div>
          </div>

          <div className="divide-y divide-border/60">
            {[
              {
                id: 'all' as const,
                label: t('Show all DMs'),
              },
              {
                id: 'game-players' as const,
                label: t('Show only DMs from people who also play the game'),
              },
              {
                id: 'none' as const,
                label: t("Don't show any DMs"),
              },
            ].map((opt) => {
              const isSelected = gameDmsVisibility === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setGameDmsVisibility(opt.id);
                    persistPermissions({ gameDmsVisibility: opt.id });
                  }}
                  className={cn(
                    'w-full p-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer',
                    isSelected ? 'bg-primary/5' : 'hover:bg-muted/40'
                  )}
                >
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/40'
                    )}
                  >
                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-background" />}
                  </div>
                  <span className={cn('text-xs', isSelected ? 'font-bold text-foreground' : 'text-foreground/90 font-medium')}>
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Related Settings card */}
        <div className="space-y-2 pt-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {t('Related Settings')}
          </div>
          <button
            type="button"
            onClick={() => {
              if (onNavigateSection) {
                onNavigateSection('connected-authorized-apps');
              } else if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'connected-authorized-apps' } }));
              }
            }}
            className="w-full p-3.5 rounded-xl border border-border bg-card/60 hover:bg-card hover:border-primary/40 flex items-center justify-between text-left transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted text-foreground group-hover:text-primary transition-colors">
                <Link2 className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Authorized Apps')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Manage your games in Authorized Apps')}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
          </button>
        </div>
      </div>

      {/* Info Modal replacing placeholder Learn More toasts */}
      <SmallDialog
        open={infoModalType !== null}
        onOpenChange={(open) => !open && setInfoModalType(null)}
        variant="default"
        icon={<ShieldAlert className="w-4 h-4 text-primary shrink-0" />}
        title={
          infoModalType === 'content-filter'
            ? t('Tentang Filter Konten Sensitif Anticeil')
            : t('Tentang Permintaan Pesan & Perlindungan DM')
        }
        description={
          infoModalType === 'content-filter'
            ? t('Filter Konten Sensitif secara aktif menilai gambar & video yang terdeteksi mengandung konten dewasa eksplisit atau grafis di setiap percakapan.')
            : t('Permintaan Pesan menahan DM pertama dari pengguna non-teman sebelum masuk ke daftar obrolan utama Anda.')
        }
        hideCancel
        confirmLabel={t('Mengerti')}
        onConfirm={() => setInfoModalType(null)}
      >
        {infoModalType === 'content-filter' ? (
          <ul className="space-y-1.5 text-[11px] text-muted-foreground list-disc pl-4">
            <li>{t('Tampilkan: Media langsung terlihat seperti obrolan biasa.')}</li>
            <li>{t('Blur: Media diburamkan dengan tombol konfirmasi klik sebelum terlihat.')}</li>
            <li>{t('Blokir: Media disembunyikan sepenuhnya dan tidak dimuat ke layar Anda.')}</li>
            <li>{t('Jika akun terhubung dengan Family Center, pengaturan minimum dikunci oleh Wali.')}</li>
          </ul>
        ) : (
          <ul className="space-y-1.5 text-[11px] text-muted-foreground list-disc pl-4">
            <li>{t('Saat aktif, pesan pertama dari anggota colony bukan teman akan masuk ke tab Permintaan Pesan.')}</li>
            <li>{t('Pesan mencurigakan/spam otomatis disaring ke folder Spam sesuai pengaturan Filter Spam Anda.')}</li>
            <li>{t('Anda juga dapat mengatur izin DM secara terpisah untuk masing-masing colony di pemilih di atas.')}</li>
          </ul>
        )}
      </SmallDialog>
    </div>
  );
}
