import { useMemo } from 'react';
import { Search, Users } from 'lucide-react';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { Input } from '@/shared/ui/input';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { GroupDmAvatar } from '@/features/colonies/components/colony-icon';
import type { ColonyChannel, ColonyMember } from '@/features/chat/domain/entities/chat-types';

export interface DmSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dmSearchQuery: string;
  setDmSearchQuery: (query: string) => void;
  dmChannels: ColonyChannel[];
  members: ColonyMember[];
  currentUser: any;
  onSelectDmChannel: (channelId: string) => void;
  onStartDM: (member: ColonyMember) => void;
  onOpenCreateGroupDm?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function DmSearchDialog({
  open,
  onOpenChange,
  dmSearchQuery,
  setDmSearchQuery,
  dmChannels,
  members,
  currentUser,
  onSelectDmChannel,
  onStartDM,
  onOpenCreateGroupDm,
  t,
}: DmSearchDialogProps) {
  const q = (dmSearchQuery || '').trim().toLowerCase();
  const safeDmChannels = Array.isArray(dmChannels) ? dmChannels : [];
  const safeMembers = Array.isArray(members) ? members : [];

  const { filteredDms, filteredMembers } = useMemo(() => {
    const seenDmKeys = new Set<string>();
    const existingDmUserIds = new Set<string>();
    const existingDmNames = new Set<string>();
    const dedupedDms: Array<{
      dm: ColonyChannel;
      isGroup: boolean;
      member?: ColonyMember;
      displayName: string;
    }> = [];

    for (const dm of safeDmChannels) {
      if (!dm?.id) continue;
      if (dm.type === 'voice' || dm.type === 'forum' || dm.type === 'kanban') continue;

      const isGroup = Boolean(dm.isGroupDm || String(dm.id).startsWith('gdm-'));
      const rawDmName = (dm.name || '').trim();

      if (isGroup) {
        const groupKey = `gdm:${dm.id}`;
        if (seenDmKeys.has(groupKey)) continue;
        seenDmKeys.add(groupKey);
        const displayName = rawDmName || t('Group DM');
        if (!q || displayName.toLowerCase().includes(q)) {
          dedupedDms.push({ dm, isGroup: true, displayName });
        }
        continue;
      }

      const member = safeMembers.find(
        (m) =>
          m?.id &&
          (dm.dmUserId === m.id ||
            dm.id === `dm-${m.id}` ||
            (String(dm.id).startsWith('dm-') && String(dm.id).includes(m.id)) ||
            (rawDmName && (m.name || '').trim().toLowerCase() === rawDmName.toLowerCase())),
      );

      const targetId = member?.id || dm.dmUserId || '';
      if (
        (currentUser?.id &&
          (targetId === currentUser.id || dm.id === `dm-${currentUser.id}`)) ||
        (member as any)?.isBot ||
        member?.role === 'bot'
      ) {
        continue;
      }

      const displayName = (member?.name || rawDmName).trim();
      if (!displayName || (!member && !dm.dmUserId && displayName.toLowerCase() === 'pengguna')) {
        continue;
      }

      const dedupeKey = targetId ? `u:${targetId}` : `n:${displayName.toLowerCase()}`;
      if (seenDmKeys.has(dedupeKey)) continue;
      seenDmKeys.add(dedupeKey);

      if (targetId) existingDmUserIds.add(targetId);
      existingDmNames.add(displayName.toLowerCase());

      if (!q || displayName.toLowerCase().includes(q)) {
        dedupedDms.push({ dm, isGroup: false, member, displayName });
      }
    }

    const seenMemberIds = new Set<string>();
    const seenMemberNames = new Set<string>();
    const dedupedMembers: ColonyMember[] = [];

    for (const m of safeMembers) {
      if (!m?.id) continue;
      if (m.id === currentUser?.id || (m as any).isBot || m.role === 'bot') continue;
      const name = (m.name || '').trim();
      const lowerName = name.toLowerCase();
      if (!name) continue;
      if (existingDmUserIds.has(m.id) || existingDmNames.has(lowerName)) continue;
      if (seenMemberIds.has(m.id) || seenMemberNames.has(lowerName)) continue;
      seenMemberIds.add(m.id);
      seenMemberNames.add(lowerName);

      if (!q || lowerName.includes(q)) {
        dedupedMembers.push(m);
      }
    }

    return { filteredDms: dedupedDms, filteredMembers: dedupedMembers };
  }, [safeDmChannels, safeMembers, currentUser?.id, q, t]);

  const hasResults = filteredDms.length > 0 || filteredMembers.length > 0;

  return (
    <MediumDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<Search className="w-4 h-4 text-primary" />}
      title={t('Cari atau mulai percakapan')}
      bodyClassName="p-0 space-y-0"
      size="md"
      footer={
        <p className="text-2xs text-muted-foreground w-full text-left">
          <span className="text-primary font-semibold">{t('Tip:')}</span>{' '}
          {t('Ketik nama anggota untuk mencari dan memulai percakapan langsung.')}
        </p>
      }
    >
      {/* Search Input */}
      <div className="px-4 py-2.5 border-b border-border">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={dmSearchQuery}
            onChange={(e) => setDmSearchQuery(e.target.value)}
            placeholder={t('Mau pergi ke mana?')}
            className="pl-9 text-sm bg-muted/40 border-border/60 h-9"
            autoFocus
          />
        </div>
      </div>

      {/* Create Group DM shortcut */}
      {onOpenCreateGroupDm && (
        <div className="px-4 py-2 border-b border-border/50 bg-muted/20 flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {t('Ingin mengobrol bersama beberapa teman?')}
          </span>
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onOpenCreateGroupDm();
            }}
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Users className="w-3.5 h-3.5" />
            <span>{t('Buat Group DM')}</span>
          </button>
        </div>
      )}

      {/* Results */}
      <div className="max-h-[320px] overflow-y-auto custom-scrollbar">
        {!hasResults ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            {t('Tidak ada hasil ditemukan.')}
          </div>
        ) : (
          <div className="py-1">
            {/* Existing DM Channels */}
            {filteredDms.length > 0 && (
              <div>
                <div className="px-4 py-1.5 text-xss font-bold text-muted-foreground/70 uppercase tracking-wider">
                  {t('Percakapan Sebelumnya')}
                </div>
                {filteredDms.map(({ dm, isGroup, member, displayName }) => (
                  <button
                    key={dm.id}
                    type="button"
                    onClick={() => {
                      onSelectDmChannel(dm.id);
                      onOpenChange(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-accent transition-colors cursor-pointer"
                  >
                    {isGroup ? (
                      <GroupDmAvatar
                        name={displayName}
                        imageUrl={(dm as any).avatar || (dm as any).iconUrl || (dm as any).imageUrl}
                        size={28}
                      />
                    ) : (
                      <CommunityAvatar
                        name={displayName}
                        imageUrl={
                          member?.avatar ||
                          (member as any)?.imageUrl ||
                          (dm as any).avatar ||
                          (dm as any).imageUrl
                        }
                        size={28}
                        status={member?.status || (dm as any).status}
                        showStatus
                      />
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-medium truncate text-foreground">
                        {member ? (
                          <DisplayNameText name={displayName} userId={member.id} />
                        ) : (
                          displayName
                        )}
                      </span>
                      {member?.customStatus && (
                        <span className="text-xss text-muted-foreground truncate">
                          {member.customStatus}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* New DM - members without existing conversation */}
            {filteredMembers.length > 0 && (
              <div>
                <div className="px-4 py-1.5 text-xss font-bold text-muted-foreground/70 uppercase tracking-wider">
                  {t('Mulai Percakapan Baru')}
                </div>
                {filteredMembers.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      onStartDM(member);
                      onOpenChange(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-2 text-left hover:bg-accent transition-colors cursor-pointer"
                  >
                    <CommunityAvatar
                      name={member.name || 'Pengguna'}
                      imageUrl={member.avatar || (member as any)?.imageUrl}
                      size={28}
                      status={member.status}
                      showStatus
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-medium truncate text-foreground">
                        <DisplayNameText name={member.name} userId={member.id} />
                      </span>
                      {member.customStatus && (
                        <span className="text-xss text-muted-foreground truncate">
                          {member.customStatus}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </MediumDialog>
  );
}
