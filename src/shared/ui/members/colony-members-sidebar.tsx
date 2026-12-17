import { useMemo, useState, useEffect } from 'react';
import { Users, Plus, Gem, Crown, Droplet, Flower2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { Colony, ColonyMember, CommunityCustomRole } from '@/core/types';
import { colonyApi } from '@/shared/api/colonies/colonies-api';
import { cn } from '@/shared/utils/index';
import { RoleBadge } from '@/shared/ui/members/role-badge';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { NameplateStage } from '@/shared/ui/nameplate-renderer';
import {
  getDeclaredNameplateTextTone,
  getNameplateTextClassName,
} from '@/shared/ui/nameplate-text-tone';
import {
  resolveCosmeticMediaUrl,
  openUserProfilePopup,
} from '@/shared/contracts/profile/profile-constants';
import { NAMEPLATE_LAYOUT } from '@/shared/contracts/profile/profile-layout';

export interface ColonyMembersSidebarProps {
  colonyId?: string;
  activeColony?: Colony | null;
  displayMembers: ColonyMember[];
  onInviteClick: () => void;
  onStartDM?: (member: ColonyMember) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColonyMembersSidebar({
  colonyId,
  activeColony: _activeColony,
  displayMembers,
  onInviteClick,
  onStartDM: _onStartDM,
  t,
}: ColonyMembersSidebarProps) {
  const [roles, setRoles] = useState<CommunityCustomRole[]>([]);
  const [hoveredMemberId, setHoveredMemberId] = useState<string | null>(null);

  useEffect(() => {
    if (!colonyId || colonyId === 'anticeil') {
      setRoles([]);
      return;
    }
    let mounted = true;
    colonyApi.getRoles(colonyId).then((fetched) => {
      if (mounted && Array.isArray(fetched)) setRoles(fetched);
    }).catch(() => {});

    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ colonyId: string; roles: CommunityCustomRole[] }>).detail;
      if (detail?.colonyId === colonyId && Array.isArray(detail.roles)) {
        setRoles(detail.roles);
      }
    };
    const onRolesChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ colonyId?: string }>).detail;
      if (detail?.colonyId && detail.colonyId !== colonyId) return;
      colonyApi
        .getRoles(colonyId)
        .then((fetched) => {
          if (mounted && Array.isArray(fetched)) setRoles(fetched);
        })
        .catch(() => {});
    };
    window.addEventListener('anticeil_colony_roles_updated', onUpdated);
    window.addEventListener('anticeil_colony_roles_changed', onRolesChanged);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_colony_roles_updated', onUpdated);
      window.removeEventListener('anticeil_colony_roles_changed', onRolesChanged);
    };
  }, [colonyId]);

  const getMemberRoleColor = (member: ColonyMember): string | undefined => {
    if (roles.length === 0) return undefined;
    const roleKey = (member.role || 'member').toLowerCase();
    const matched = roles.find(
      (r) =>
        r.name?.toLowerCase() === roleKey ||
        r.id?.toLowerCase().includes(roleKey),
    );
    const everyone = roles.find((r) => r.id === 'everyone');
    const col = matched?.color || everyone?.color;
    if (!col || col.toLowerCase() === '#94a3b8') return undefined;
    return col;
  };
  const roleGroups = useMemo(
    () => [
      {
        key: 'owner',
        title: t('Pemilik Colony'),
        filter: (m: ColonyMember) => m.role === 'owner',
      },
      {
        key: 'admin',
        title: t('Admin Colony'),
        filter: (m: ColonyMember) => m.role === 'admin',
      },
      {
        key: 'bot',
        title: t('Bot & Integrasi'),
        filter: (m: ColonyMember) => m.role === 'bot',
      },
      {
        key: 'online',
        title: t('Online'),
        filter: (m: ColonyMember) =>
          m.role !== 'owner' && m.role !== 'admin' && m.role !== 'bot' && m.status !== 'offline',
      },
      {
        key: 'offline',
        title: t('Offline'),
        filter: (m: ColonyMember) =>
          m.role !== 'owner' && m.role !== 'admin' && m.role !== 'bot' && m.status === 'offline',
      },
    ],
    [t],
  );

  return (
    <div className="flex flex-col h-full bg-sidebar border-l border-sidebar-border select-none w-full overflow-hidden">
      {/* Header: NON-SCROLLABLE APP BAR */}
      <div className="h-12 border-b border-sidebar-border px-4 flex items-center justify-between font-semibold text-xs text-muted-foreground label-caps shrink-0 bg-sidebar z-10">
        <span>
          {t('Anggota Colony')} ({displayMembers.length})
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="size-6 text-muted-foreground hover:text-foreground cursor-pointer"
          onClick={onInviteClick}
          title={t('Undang Anggota')}
        >
          <Plus className="size-3.5" />
        </Button>
      </div>

      {/* Members List: SCROLLABLE DAFTAR ANGGOTA */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 custom-scrollbar">
        {displayMembers.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-4 text-center py-8">
            <Users className="size-8 text-muted-foreground/30 mb-2" />
            <p className="text-xs text-muted-foreground/60">{t('Belum ada anggota')}</p>
          </div>
        ) : (
          roleGroups.map((r) => {
            const matchedMembers = displayMembers.filter(r.filter);
            if (matchedMembers.length === 0) return null;

            return (
              <div key={r.key} className="mb-4">
                <div className="px-2 mb-1.5 text-xss font-bold text-muted-foreground/70 label-caps flex items-center justify-between">
                  <span>{r.title}</span>
                  <span>{matchedMembers.length}</span>
                </div>
                <div className="space-y-0.5">
                  {matchedMembers.map((member) => {
                    const anyMember = member as any;
                    const memberNameplate = anyMember.nameplate;
                    const memberCustomUrls = anyMember.customCosmeticUrls;
                    const hasNameplate = Boolean(memberNameplate && memberNameplate !== 'none');
                    return (
                    <button
                      key={member.id}
                      onMouseEnter={() => setHoveredMemberId(member.id)}
                      onMouseLeave={() => setHoveredMemberId((prev) => (prev === member.id ? null : prev))}
                      onClick={() =>
                        openUserProfilePopup({
                          userId: member.id,
                          member,
                          anchor: 'top-right',
                          source: 'member-list',
                        })
                      }
                      className={cn(
                        'w-full relative flex items-center justify-start gap-2.5 px-2.5 text-left transition-colors group cursor-pointer',
                        hasNameplate
                          ? 'aspect-[5/1] py-0'
                          : 'py-1.5 rounded-md overflow-hidden hover:bg-sidebar-accent',
                      )}
                    >
                      {hasNameplate && (
                        <NameplateStage
                          nameplateId={memberNameplate}
                          imageUrl={resolveCosmeticMediaUrl(
                            'nameplate',
                            memberNameplate,
                            memberCustomUrls,
                          )}
                          playMode="on-active"
                          active={hoveredMemberId === member.id}
                          className="absolute inset-0 z-0 pointer-events-none"
                        />
                      )}
                      <CommunityAvatar
                        name={member.name}
                        imageUrl={member.avatar}
                        avatarDecoration={anyMember.avatarDecoration}
                        avatarDecorationUrl={resolveCosmeticMediaUrl(
                          'avatarDecoration',
                          anyMember.avatarDecoration,
                          memberCustomUrls,
                        )}
                        size={NAMEPLATE_LAYOUT.SIZES.compact.avatarPx}
                        status={member.status}
                        showStatus
                        className="z-10"
                      />
                      <div className="flex flex-col min-w-0 flex-1 relative z-10">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <DisplayNameText
                            name={member.name}
                            userId={member.id}
                            displayNameStyle={(member as any).displayNameStyle}
                            style={
                              getMemberRoleColor(member)
                                ? { color: getMemberRoleColor(member) }
                                : undefined
                            }
                            className={cn(
                              'truncate',
                              hasNameplate
                                ? cn(
                                    NAMEPLATE_LAYOUT.SIZES.compact.nameClass,
                                    getNameplateTextClassName(
                                      getDeclaredNameplateTextTone(memberNameplate),
                                    ),
                                  )
                                : cn(
                                    'text-xs font-medium',
                                    member.status === 'offline'
                                      ? 'text-muted-foreground/60'
                                      : 'text-foreground group-hover:text-primary',
                                  ),
                            )}
                          />
                          <RoleBadge role={member.role} roleLabel={member.roleLabel} />
                          {member.isBooster && (
                            <span title={t('Colony Booster')} className="text-accent-pink-text shrink-0">
                              <Gem className="size-3" />
                            </span>
                          )}
                          {member.subscriptionPlan === 'royal_enterprise' && (
                            <span title={t('Royal')} className="text-tier-royal-text shrink-0">
                              <Crown className="size-3" />
                            </span>
                          )}
                          {member.subscriptionPlan === 'nectar_boost' && (
                            <span title={t('Nectar')} className="text-tier-nectar-text shrink-0">
                              <Droplet className="size-3" />
                            </span>
                          )}
                          {member.subscriptionPlan === 'nectar_basic' && (
                            <span title={t('Pollen Tier')} className="text-tier-pollen-text shrink-0">
                              <Flower2 className="size-3" />
                            </span>
                          )}
                        </div>
                        {member.customStatus && (
                          <span className="text-xss text-muted-foreground/70 truncate">
                            {member.customStatus}
                          </span>
                        )}
                      </div>
                    </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
