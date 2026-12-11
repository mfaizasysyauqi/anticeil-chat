import { useMemo, useEffect, useRef } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { ColonyMember, ColonyCustomRole } from '@/features/chat/domain/entities/chat-types';

export type MentionOptionType = 'member' | 'special' | 'role';

export interface MentionOption {
  id: string;
  type: MentionOptionType;
  label: string;
  value: string;
  name: string;
  userId?: string;
  tag?: string;
  avatar?: string | null;
  status?: 'online' | 'idle' | 'offline';
  description?: string;
  color?: string;
}

interface MentionAutocompleteProps {
  isOpen: boolean;
  query: string;
  members?: ColonyMember[];
  roles?: ColonyCustomRole[];
  selectedIndex: number;
  onSelect: (item: MentionOption) => void;
  onHoverIndex?: (index: number) => void;
}

export function MentionAutocomplete({
  isOpen,
  query,
  members = [],
  roles = [],
  selectedIndex,
  onSelect,
  onHoverIndex,
}: MentionAutocompleteProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const cleanQuery = (query || '').toLowerCase().trim();

  // 1. Build members list
  const memberOptions = useMemo<MentionOption[]>(() => {
    const atlasOption: MentionOption = {
      id: 'special_atlas',
      type: 'member',
      label: 'Atlas Agent',
      value: '@atlas',
      name: 'Atlas Agent',
      tag: '@atlas',
      avatar: '/atlas-head.png',
      status: 'online',
      description: t('Tanya asisten pintar AI Atlas di saluran ini.'),
    };

    const regularMembers = members.map((m) => {
      const cleanName = m.name?.trim() || t('Pengguna');
      const cleanUsername = (m.username?.replace(/^@/, '').trim())
        || (m.email ? m.email.split('@')[0]?.trim() : '')
        || cleanName.toLowerCase().replace(/\s+/g, '');
      const handle = `@${cleanUsername}`;

      return {
        id: `member_${m.id}`,
        type: 'member' as MentionOptionType,
        label: cleanName,
        value: `@${cleanUsername}`,
        name: cleanName,
        userId: m.id,
        tag: handle,
        avatar: m.avatar,
        status: m.status || 'offline',
      };
    });

    return [atlasOption, ...regularMembers];
  }, [members, t]);

  // 2. Special Mentions matching Discord
  const specialOptions = useMemo<MentionOption[]>(() => {
    return [
      {
        id: 'special_everyone',
        type: 'special',
        label: '@everyone',
        value: '@everyone',
        name: '@everyone',
        description: t('Notify everyone who has permission to view this channel.'),
      },
      {
        id: 'special_here',
        type: 'special',
        label: '@here',
        value: '@here',
        name: '@here',
        description: t('Notify everyone online who has permission to view this channel.'),
      },
      {
        id: 'special_game',
        type: 'special',
        label: '@game',
        value: '@game',
        name: '@game',
        description: t('Mention a game'),
      },
      {
        id: 'special_time',
        type: 'special',
        label: '@time',
        value: '@time',
        name: '@time',
        description: t("Refer to a time dynamically in the viewer's time zone"),
      },
    ];
  }, [t]);

  // 3. Roles list
  const roleOptions = useMemo<MentionOption[]>(() => {
    const list: MentionOption[] = [];
    const validRoles = roles.length > 0 ? roles : [
      {
        id: 'role_new_role',
        colonyId: 'colony-1',
        name: 'new role',
        color: 'var(--muted-foreground)',
        permissions: ['VIEW_CHANNEL', 'SEND_MESSAGES'],
      },
    ];

    validRoles.forEach((r) => {
      const roleName = r.name.replace(/^@/, '').trim();
      list.push({
        id: `role_${r.id}`,
        type: 'role',
        label: `@${roleName}`,
        value: `@${roleName}`,
        name: `@${roleName}`,
        description: t('Notify users with this role who have permission to view this channel.'),
        color: r.color || 'var(--muted-foreground)',
      });
    });

    return list;
  }, [roles, t]);

  // Filter based on cleanQuery
  const filteredMembers = useMemo(() => {
    if (!cleanQuery) return memberOptions;
    return memberOptions.filter((m) =>
      m.name.toLowerCase().includes(cleanQuery) ||
      m.value.toLowerCase().includes(cleanQuery) ||
      (m.tag && m.tag.toLowerCase().includes(cleanQuery))
    );
  }, [memberOptions, cleanQuery]);

  const filteredSpecial = useMemo(() => {
    if (!cleanQuery) return specialOptions;
    return specialOptions.filter((s) =>
      s.label.toLowerCase().includes(cleanQuery) ||
      s.label.replace(/^@/, '').toLowerCase().includes(cleanQuery)
    );
  }, [specialOptions, cleanQuery]);

  const filteredRoles = useMemo(() => {
    if (!cleanQuery) return roleOptions;
    return roleOptions.filter((r) =>
      r.label.toLowerCase().includes(cleanQuery) ||
      r.label.replace(/^@/, '').toLowerCase().includes(cleanQuery)
    );
  }, [roleOptions, cleanQuery]);

  // Combined flat list for keyboard navigation
  const flatItems = useMemo(() => {
    return [...filteredMembers, ...filteredSpecial, ...filteredRoles];
  }, [filteredMembers, filteredSpecial, filteredRoles]);

  // Auto-scroll selected item into view
  useEffect(() => {
    if (!containerRef.current) return;
    const activeEl = containerRef.current.querySelector('[data-selected="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  if (!isOpen || flatItems.length === 0) return null;

  let currentIndexTracker = 0;

  return (
    <div
      ref={containerRef}
      className="w-full mb-2 bg-popover border border-border/80 shadow-2xl rounded-xl overflow-hidden max-h-72 overflow-y-auto custom-scrollbar p-1.5 z-50 select-none animate-in slide-in-from-bottom-2 duration-150"
    >
      {/* 1. Members Section */}
      {filteredMembers.length > 0 && (
        <div className="mb-1">
          <div className="text-2xs font-bold text-muted-foreground/80 uppercase px-3 py-1 tracking-wider">
            {t('Members')}
          </div>
          <div className="space-y-0.5">
            {filteredMembers.map((item) => {
              const itemIdx = currentIndexTracker++;
              const isSelected = itemIdx === selectedIndex;

              return (
                <div
                  key={item.id}
                  data-selected={isSelected}
                  onClick={() => onSelect(item)}
                  onMouseEnter={() => onHoverIndex?.(itemIdx)}
                  className={cn(
                    'flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors',
                    isSelected
                      ? 'bg-accent text-accent-foreground'
                      : 'hover:bg-muted text-foreground'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <CommunityAvatar
                      imageUrl={item.avatar}
                      name={item.name}
                      size={24}
                      status={item.status}
                      showStatus={true}
                      className="w-6 h-6 rounded-full shrink-0"
                    />
                    <DisplayNameText name={item.name} userId={item.userId} className="font-semibold text-sm truncate" />
                    {item.id === 'special_atlas' && (
                      <span className="px-1.5 py-0.2 bg-info/20 text-info-text border border-info/30 text-[9px] font-bold rounded uppercase tracking-wider shrink-0">
                        {t('AI')}
                      </span>
                    )}
                  </div>
                  {item.tag && (
                    <span className="text-xs text-muted-foreground/80 font-mono shrink-0">
                      {item.tag}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Special Mentions Section */}
      {filteredSpecial.length > 0 && (
        <div className="mb-1 space-y-0.5">
          {filteredSpecial.map((item) => {
            const itemIdx = currentIndexTracker++;
            const isSelected = itemIdx === selectedIndex;

            return (
              <div
                key={item.id}
                data-selected={isSelected}
                onClick={() => onSelect(item)}
                onMouseEnter={() => onHoverIndex?.(itemIdx)}
                className={cn(
                  'flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors gap-3',
                  isSelected
                    ? 'bg-accent text-accent-foreground'
                    : 'hover:bg-muted text-foreground'
                )}
              >
                <span className="font-semibold text-sm shrink-0">
                  {item.label}
                </span>
                {item.description && (
                  <span className="text-xs text-muted-foreground/80 text-right truncate">
                    {item.description}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Roles Section */}
      {filteredRoles.length > 0 && (
        <div className="space-y-0.5">
          {filteredRoles.map((item) => {
            const itemIdx = currentIndexTracker++;
            const isSelected = itemIdx === selectedIndex;

            return (
              <div
                key={item.id}
                data-selected={isSelected}
                onClick={() => onSelect(item)}
                onMouseEnter={() => onHoverIndex?.(itemIdx)}
                className={cn(
                  'flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors gap-3',
                  isSelected
                    ? 'bg-accent text-accent-foreground'
                    : 'hover:bg-muted text-foreground'
                )}
              >
                <span
                  className="font-semibold text-sm shrink-0"
                  style={{ color: item.color || 'var(--muted-foreground)' }}
                >
                  {item.label}
                </span>
                {item.description && (
                  <span className="text-xs text-muted-foreground/80 text-right truncate">
                    {item.description}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
