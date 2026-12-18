import { useMemo, useState } from 'react';
import { Users, Plus, Gem, Crown, Droplet, Flower2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { Colony, ColonyMember } from '@/core/types';
import { cn } from '@/shared/utils/index';
import { RoleBadge } from '@/shared/ui/members/role-badge';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { NameplateRowPreview } from '@/shared/ui/nameplate-renderer';
import {
  getNameplateTextClassName,
  useNameplateTextTone,
} from '@/shared/ui/nameplate-text-tone';
import {
  resolveCosmeticMediaUrl,
  openUserProfilePopup,
} from '@/shared/contracts/profile/profile-constants';
import { NAMEPLATE_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import { presenceColor } from '@/shared/utils/presence-color';

export interface ColonyMembersSidebarProps {
  colonyId?: string;
  activeColony?: Colony | null;
  displayMembers: ColonyMember[];
  onInviteClick: () => void;
  onStartDM?: (member: ColonyMember) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

type Translate = (key: string, params?: Record<string, any>) => string;

function MemberBadges({ member, t }: { member: ColonyMember; t: Translate }) {
  return (
    <>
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
    </>
  );
}

interface MemberRowProps {
  member: ColonyMember;
  isHovered: boolean;
  onHoverChange: (memberId: string | null) => void;
  t: Translate;
}

function MemberRow({ member, isHovered, onHoverChange, t }: MemberRowProps) {
  const memberNameplate = member.nameplate;
  const memberCustomUrls = member.customCosmeticUrls;
  const hasNameplate = Boolean(memberNameplate && memberNameplate !== 'none');

  const nameplateMediaUrl = hasNameplate
    ? resolveCosmeticMediaUrl('nameplate', memberNameplate, memberCustomUrls)
    : null;

  const nameplateTextTone = useNameplateTextTone({
    nameplateId: memberNameplate,
    imageUrl: nameplateMediaUrl,
  });

  const openProfile = () =>
    openUserProfilePopup({
      userId: member.id,
      member,
      anchor: 'top-right',
      source: 'member-list',
    });

  if (hasNameplate) {
    return (
      <button
        onMouseEnter={() => onHoverChange(member.id)}
        onMouseLeave={() => onHoverChange(null)}
        onClick={openProfile}
        className="w-full relative block text-left group cursor-pointer"
      >
        <NameplateRowPreview
          nameplateId={memberNameplate}
          imageUrl={nameplateMediaUrl}
          displayName={member.name}
          userId={member.id}
          displayNameStyle={member.displayNameStyle}
          avatarUrl={member.avatar}
          avatarDecoration={member.avatarDecoration}
          avatarDecorationUrl={resolveCosmeticMediaUrl(
            'avatarDecoration',
            member.avatarDecoration,
            memberCustomUrls,
          )}
          statusColor={presenceColor(member.status)}
          active={isHovered}
          playMode="on-active"
          textClassName={getNameplateTextClassName(nameplateTextTone)}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-20 flex items-center gap-1 pointer-events-none">
          <MemberBadges member={member} t={t} />
        </div>
      </button>
    );
  }

  return (
    <button
      onMouseEnter={() => onHoverChange(member.id)}
      onMouseLeave={() => onHoverChange(null)}
      onClick={openProfile}
      className="w-full relative flex items-center justify-start gap-2.5 px-2.5 py-1.5 rounded-md overflow-hidden text-left transition-colors hover:bg-sidebar-accent group cursor-pointer"
    >
      <CommunityAvatar
        name={member.name}
        imageUrl={member.avatar}
        avatarDecoration={member.avatarDecoration}
        avatarDecorationUrl={resolveCosmeticMediaUrl(
          'avatarDecoration',
          member.avatarDecoration,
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
            displayNameStyle={member.displayNameStyle}
            className={cn(
              'truncate text-xs font-medium',
              member.status === 'offline' ? 'text-muted-foreground' : 'text-foreground',
            )}
          />
          <MemberBadges member={member} t={t} />
        </div>
        {member.customStatus && (
          <span className="text-xss text-muted-foreground/70 truncate">{member.customStatus}</span>
        )}
      </div>
    </button>
  );
}

export function ColonyMembersSidebar({
  colonyId: _colonyId,
  activeColony: _activeColony,
  displayMembers,
  onInviteClick,
  onStartDM: _onStartDM,
  t,
}: ColonyMembersSidebarProps) {
  const [hoveredMemberId, setHoveredMemberId] = useState<string | null>(null);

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
                  {matchedMembers.map((member) => (
                    <MemberRow
                      key={member.id}
                      member={member}
                      isHovered={hoveredMemberId === member.id}
                      onHoverChange={setHoveredMemberId}
                      t={t}
                    />
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
