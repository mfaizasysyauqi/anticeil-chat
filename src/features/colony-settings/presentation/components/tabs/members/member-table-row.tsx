import { Plus, Crown, Check, Clock, MoreVertical, UserX, Ban } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';import {
  SettingsCheckbox,
  SettingsBadge,
  SettingsTableRow,
  SettingsTableCell,
  SettingsButton,
} from '@/shared/ui/settings-ui';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import { api } from '@/core/network/api';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import type { ColonyMember, CommunityCustomRole } from '@/features/chat/domain/entities/chat-types';

function formatMemberDateLabel(iso?: string | null, fallback = '-'): string {
  if (!iso) return fallback;
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return fallback;
  const diffDays = Math.floor((Date.now() - ts) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Hari ini';
  if (diffDays < 30) return `${diffDays} hari lalu`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} bulan lalu`;
  return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

interface MemberTableRowProps {
  m: ColonyMember;
  currentUser: ColonyMember | null;
  activeColonyId: string;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  serverRoles: CommunityCustomRole[];
  timeoutsMap: Record<string, { until: string; reason?: string }>;
  setTimeoutsMap: Dispatch<SetStateAction<Record<string, { until: string; reason?: string }>>>;
  setTimeoutTarget: (member: ColonyMember) => void;
  setTimeoutDurationSec: (value: string) => void;
  setTimeoutReason: (value: string) => void;
  onUpdateMembers?: (updater: (prev: ColonyMember[]) => ColonyMember[]) => void;
  onInitiateBan: (member: ColonyMember) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function MemberTableRow({
  m,
  currentUser,
  activeColonyId,
  isSelected,
  onToggleSelect,
  serverRoles,
  timeoutsMap,
  setTimeoutsMap,
  setTimeoutTarget,
  setTimeoutDurationSec,
  setTimeoutReason,
  onUpdateMembers,
  onInitiateBan,
  t,
}: MemberTableRowProps) {
  const isMe =
    m.id === currentUser?.id || m.email === currentUser?.email;

  return (
    <SettingsTableRow
      className={cn('group', isSelected && 'border-primary/40')}
    >
      <SettingsTableCell>
        <SettingsCheckbox
          checked={isSelected}
          onCheckedChange={() => onToggleSelect(m.id)}
          aria-label={m.name}
        />
      </SettingsTableCell>

      <SettingsTableCell>
        <div className="flex items-center gap-3">
          <CommunityAvatar
            name={m.name}
            imageUrl={m.avatar}
            size={34}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <DisplayNameText
                name={m.name}
                userId={m.id}
                className="font-bold text-foreground text-xs truncate"
              />
              {isMe && (
                <SettingsBadge tone="default" className="text-[9px] py-0 px-1.5">
                  {t('You')}
                </SettingsBadge>
              )}
            </div>
            <span className="text-xss text-muted-foreground block truncate">
              @{m.name.toLowerCase().replace(/\s+/g, '_')}
            </span>
          </div>
        </div>
      </SettingsTableCell>

      <SettingsTableCell className="text-foreground/80">
        {formatMemberDateLabel(m.joinedAt)}
      </SettingsTableCell>

      <SettingsTableCell className="text-foreground/80">
        {formatMemberDateLabel((m as any).accountCreatedAt || (m as any).created)}
      </SettingsTableCell>

      <SettingsTableCell className="text-muted-foreground">
        {(m as any).joinMethod || t('Invite link')}
      </SettingsTableCell>

      <SettingsTableCell>
        <div className="flex items-center gap-1.5 flex-wrap">
          <SettingsBadge
            tone={
              m.role === 'owner'
                ? 'warning'
                : m.role === 'admin'
                  ? 'destructive'
                  : m.role === 'moderator'
                    ? 'primary'
                    : 'default'
            }
          >
            ● {m.role}
          </SettingsBadge>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="size-5 rounded-full border border-border bg-transparent hover:border-foreground/50 text-muted-foreground hover:text-foreground flex items-center justify-center text-xs transition-colors cursor-pointer"
                title={t('Ubah peran')}
              >
                <Plus className="w-3 h-3" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-40">
              {Array.from(
                new Set([
                  'owner',
                  'admin',
                  'moderator',
                  'member',
                  ...serverRoles.map((sr) => sr.name),
                ]),
              ).map((r) => (
                <DropdownMenuItem
                  key={r}
                  onClick={async () => {
                    try {
                      await colonyApi.updateMemberRole(activeColonyId, m.id, r);
                      onUpdateMembers?.((prev) =>
                        prev.map((item) =>
                          item.id === m.id
                            ? { ...item, role: r }
                            : item,
                        ),
                      );
                      toast.success(
                        t('Peran {{name}} diubah menjadi {{role}}', { name: m.name, role: r }),
                      );
                    } catch (err: any) {
                      toast.error(err?.message || t('Gagal mengubah peran anggota.'));
                    }
                  }}
                  className="text-xs capitalize cursor-pointer"
                >
                  {m.role?.toLowerCase() === r.toLowerCase() && (
                    <Check className="w-3 h-3 mr-1.5 text-primary" />
                  )}
                  {r}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </SettingsTableCell>

      <SettingsTableCell>
        <div className="flex items-center gap-1.5 text-muted-foreground flex-wrap">
          {m.role === 'owner' && (
            <span title={t('Owner')}>
              <Crown className="w-3.5 h-3.5 text-warning" />
            </span>
          )}
          <span
            className={cn(
              'size-2 rounded-full border',
              m.status === 'online'
                ? 'bg-success border-success'
                : 'border-muted-foreground/50 bg-transparent',
            )}
            title={m.status === 'online' ? t('Online') : t('Offline')}
          />
          {timeoutsMap[m.id] && new Date(timeoutsMap[m.id].until).getTime() > Date.now() && (
            <SettingsBadge tone="warning" className="text-[9px] py-0 px-1.5">
              <Clock className="w-2.5 h-2.5 mr-1 inline" />
              {t('Timeout')}
            </SettingsBadge>
          )}
        </div>
      </SettingsTableCell>

      <SettingsTableCell className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SettingsButton
              variant="ghost"
              size="icon-sm"
            >
              <MoreVertical className="w-4 h-4" />
            </SettingsButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              onClick={async () => {
                const newNick = prompt(
                  t('Masukkan nama panggilan baru:'),
                  (m as any).nickname || m.name,
                );
                if (newNick && newNick.trim()) {
                  const trimmed = newNick.trim();
                  try {
                    await api.put(
                      `/v1/colonies/${encodeURIComponent(activeColonyId)}/members/${encodeURIComponent(m.id)}/nickname`,
                      { nickname: trimmed },
                    );
                    onUpdateMembers?.((prev) =>
                      prev.map((item) =>
                        item.id === m.id
                          ? { ...item, name: trimmed, nickname: trimmed }
                          : item,
                      ),
                    );
                    toast.success(t('Nama panggilan diperbarui!'));
                  } catch (err: any) {
                    toast.error(err?.message || t('Gagal memperbarui nama panggilan'));
                  }
                }
              }}
              className="text-xs cursor-pointer"
            >
              {t('Change Nickname')}
            </DropdownMenuItem>
            {!isMe && m.role !== 'owner' && (
              <>
                <DropdownMenuSeparator />
                {timeoutsMap[m.id] && new Date(timeoutsMap[m.id].until).getTime() > Date.now() ? (
                  <DropdownMenuItem
                    onClick={async () => {
                      try {
                        await colonyApi.removeMemberTimeout(activeColonyId, m.id);
                        setTimeoutsMap((prev) => {
                          const next = { ...prev };
                          delete next[m.id];
                          return next;
                        });
                        toast.success(t('Timeout untuk {{name}} dicabut.', { name: m.name }));
                      } catch (err: any) {
                        toast.error(err?.message || t('Gagal mencabut timeout.'));
                      }
                    }}
                    className="text-xs text-primary cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                    {t('Cabut Timeout')}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem
                    onClick={() => {
                      setTimeoutTarget(m);
                      setTimeoutDurationSec('300');
                      setTimeoutReason('');
                    }}
                    className="text-xs text-warning-text cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                    {t('Timeout')} {m.name}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={async () => {
                    try {
                      await colonyApi.kickMember(activeColonyId, m.id);
                      onUpdateMembers?.((prev) =>
                        prev.filter((item) => item.id !== m.id),
                      );
                      toast.success(
                        t('{{name}} telah dikeluarkan dari colony.', { name: m.name }),
                      );
                    } catch (err: any) {
                      toast.error(err?.message || t('Gagal mengeluarkan anggota'));
                    }
                  }}
                  className="text-xs text-warning cursor-pointer"
                >
                  <UserX className="w-3.5 h-3.5 mr-1.5" />
                  {t('Kick')} {m.name}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onInitiateBan(m)}
                  className="text-xs text-destructive hover:text-destructive cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5 mr-1.5" />
                  {t('Ban')} {m.name}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SettingsTableCell>
    </SettingsTableRow>
  );
}
