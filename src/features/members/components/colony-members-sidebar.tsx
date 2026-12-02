import React, { useMemo, useState, useEffect } from 'react';
import { Users, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { ColonyMember, CommunityCustomRole } from '@/chat/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { cn } from '@/lib/utils';
import { RoleBadge } from './role-badge';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { NameplateRenderer } from '@/features/profile/components/nameplate-renderer';
import { resolveCosmeticMediaUrl } from '@/features/profile/data/profile-constants';

export interface ColonyMembersSidebarProps {
  colonyId?: string;
  displayMembers: ColonyMember[];
  onInviteClick: () => void;
  onStartDM: (member: ColonyMember) => void;
  t: (key: string) => string;
}

export function ColonyMembersSidebar({
  colonyId,
  displayMembers,
  onInviteClick,
  onStartDM,
  t,
}: ColonyMembersSidebarProps) {
  const [roles, setRoles] = useState<CommunityCustomRole[]>([]);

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
    window.addEventListener('anticeil_colony_roles_updated', onUpdated);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_colony_roles_updated', onUpdated);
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
      <div className="h-12 border-b border-sidebar-border px-4 flex items-center justify-between font-semibold text-xs text-muted-foreground uppercase tracking-wider shrink-0 bg-sidebar z-10">
        <span>
          {t('Anggota Colony')} ({displayMembers.length})
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-muted-foreground hover:text-foreground cursor-pointer"
          onClick={onInviteClick}
          title={t('Undang Anggota')}
        >
          <Plus className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Members List: SCROLLABLE DAFTAR ANGGOTA */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 custom-scrollbar">
        {displayMembers.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-4 text-center py-8">
            <Users className="w-8 h-8 text-muted-foreground/30 mb-2" />
            <p className="text-xs text-muted-foreground/60">{t('Belum ada anggota')}</p>
          </div>
        ) : (
          roleGroups.map((r) => {
            const matchedMembers = displayMembers.filter(r.filter);
            if (matchedMembers.length === 0) return null;

            return (
              <div key={r.key} className="mb-4">
                <div className="px-2 mb-1.5 text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wider flex items-center justify-between">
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
                      onClick={() => onStartDM(member)}
                      className="w-full relative overflow-hidden flex items-center gap-2.5 px-2 py-1.5 rounded-md text-left transition-colors hover:bg-sidebar-accent group cursor-pointer"
                    >
                      {hasNameplate && (
                        <NameplateRenderer
                          nameplateId={memberNameplate}
                          imageUrl={resolveCosmeticMediaUrl('nameplate', memberNameplate, memberCustomUrls)}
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
                        size={28}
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
                              'text-xs font-medium truncate',
                              member.status === 'offline'
                                ? 'text-muted-foreground/60'
                                : 'text-foreground group-hover:text-primary',
                            )}
                          />
                          <RoleBadge role={member.role} roleLabel={member.roleLabel} />
                          {member.isBooster && (
                            <span title={t('Colony Booster 💎')} className="text-pink-500 shrink-0 text-xs">
                              💎
                            </span>
                          )}
                          {member.subscriptionPlan === 'royal_enterprise' && (
                            <span title={t('Royal Enterprise 👑')} className="text-amber-300 shrink-0 text-xs">
                              👑
                            </span>
                          )}
                          {member.subscriptionPlan === 'nectar_boost' && (
                            <span title={t('Nectar VIP 🍯')} className="text-amber-400 shrink-0 text-xs">
                              🍯
                            </span>
                          )}
                          {member.subscriptionPlan === 'nectar_basic' && (
                            <span title={t('Pollen Tier 🌼')} className="text-yellow-400 shrink-0 text-xs">
                              🌼
                            </span>
                          )}
                        </div>
                        {member.username && (
                          <span className="text-[10px] text-muted-foreground/60 truncate font-mono leading-none mt-0.5">
                            @{member.username}
                          </span>
                        )}
                        {member.customStatus && (
                          <span className="text-[10px] text-muted-foreground/70 truncate">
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
