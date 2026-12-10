import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  ScrollText,
  ChevronRight,
  ChevronDown,
  Flag,
  Settings2,
  Hash,
  KeyRound,
  Trash2,
  UserPlus,
  Ban,
  UserX,
  Webhook,
  Music,
  Smile,
  Shield,
  Zap,
  Pin,
  RefreshCw,
  Download,
  Search,
  Blocks,
  Tv,
} from 'lucide-react';
import { Select, SelectItem, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  SettingsPageHeader,
  SettingsCard,
  SettingsEmptyState,
  SettingsSelectTrigger,
  SettingsSelectContent,
} from '@/components/ui/settings-ui';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { getSocket } from '@/providers/socket-provider';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import type { Colony, CommunityAuditEntry, ColonyMember } from '@/chat/chat-types';
import { toast } from 'sonner';

interface AuditLogTabProps {
  activeColony: Colony;
  members?: ColonyMember[];
  serverAuditLogs: CommunityAuditEntry[];
  setServerAuditLogs: React.Dispatch<React.SetStateAction<CommunityAuditEntry[]>>;
  t: (key: string, params?: Record<string, any>) => string;
}

type AuditCategory =
  | 'server'
  | 'roles'
  | 'channels'
  | 'moderation'
  | 'expressions'
  | 'invites'
  | 'webhooks'
  | 'apps';

interface AuditActionDescriptor {
  verb: string;
  category: AuditCategory;
  kind:
    | 'role_create'
    | 'role_update'
    | 'role_delete'
    | 'server_update'
    | 'server_boost'
    | 'channel_create'
    | 'channel_update'
    | 'channel_delete'
    | 'message_pin'
    | 'member_ban'
    | 'member_unban'
    | 'member_kick'
    | 'member_role'
    | 'member_join'
    | 'automod_block'
    | 'invite_create'
    | 'invite_revoke'
    | 'sound_create'
    | 'sound_delete'
    | 'emoji_create'
    | 'emoji_delete'
    | 'sticker_create'
    | 'sticker_delete'
    | 'webhook_event'
    | 'app_event'
    | 'integration_event';
}

const AUDIT_ACTION_META: Record<string, AuditActionDescriptor> = {
  HUB_CREATED: { verb: 'membuat colony', category: 'server', kind: 'server_update' },
  HUB_UPDATED: { verb: 'memperbarui pengaturan colony', category: 'server', kind: 'server_update' },
  SERVER_BOOST: { verb: 'memberikan Colony Boost ke', category: 'server', kind: 'server_boost' },
  ONBOARDING_UPDATED: { verb: 'memperbarui orientasi anggota pada', category: 'server', kind: 'server_update' },
  SAFETY_SETTINGS_UPDATED: { verb: 'memperbarui keamanan & moderasi pada', category: 'moderation', kind: 'automod_block' },
  SERVER_TAG_UPDATED: { verb: 'memperbarui tag colony', category: 'server', kind: 'server_update' },
  ACCESS_SETTINGS_UPDATED: { verb: 'mengubah akses & visibilitas colony', category: 'server', kind: 'server_update' },
  TEMPLATE_SYNC: { verb: 'menyinkronkan template colony', category: 'server', kind: 'server_update' },
  TEMPLATE_DELETE: { verb: 'menghapus template colony', category: 'server', kind: 'server_update' },
  CHANNEL_CREATED: { verb: 'membuat saluran', category: 'channels', kind: 'channel_create' },
  CHANNEL_UPDATED: { verb: 'memperbarui saluran', category: 'channels', kind: 'channel_update' },
  CHANNEL_DELETED: { verb: 'menghapus saluran', category: 'channels', kind: 'channel_delete' },
  CHANNEL_PERMISSION_UPDATE: { verb: 'mengubah izin saluran', category: 'roles', kind: 'role_update' },
  CHANNEL_PERMISSION_DELETE: { verb: 'menghapus aturan izin saluran', category: 'roles', kind: 'role_delete' },
  MESSAGE_PINNED: { verb: 'menyematkan pesan di', category: 'channels', kind: 'message_pin' },
  MESSAGE_UNPINNED: { verb: 'melepas sematan pesan di', category: 'channels', kind: 'message_pin' },
  ROLE_CREATED: { verb: 'membuat peran baru', category: 'roles', kind: 'role_create' },
  ROLE_UPDATED: { verb: 'memperbarui peran', category: 'roles', kind: 'role_update' },
  ROLE_DELETED: { verb: 'menghapus peran', category: 'roles', kind: 'role_delete' },
  MEMBER_ROLE_CHANGE: { verb: 'mengubah peran anggota', category: 'roles', kind: 'member_role' },
  MEMBER_KICK: { verb: 'mengeluarkan anggota', category: 'moderation', kind: 'member_kick' },
  MEMBER_BAN: { verb: 'memblokir anggota', category: 'moderation', kind: 'member_ban' },
  MEMBER_UNBAN: { verb: 'membuka blokir anggota', category: 'moderation', kind: 'member_unban' },
  MEMBER_TIMEOUT: { verb: 'memberikan timeout sementara pada', category: 'moderation', kind: 'member_kick' },
  MEMBER_TIMEOUT_REMOVED: { verb: 'mencabut timeout untuk', category: 'moderation', kind: 'member_unban' },
  MEMBER_PRUNE: { verb: 'membersihkan anggota tidak aktif', category: 'moderation', kind: 'member_kick' },
  MEMBER_NICKNAME_UPDATE: { verb: 'mengubah nama panggilan', category: 'moderation', kind: 'member_role' },
  MEMBER_WARN: { verb: 'memberikan peringatan kepada', category: 'moderation', kind: 'automod_block' },
  MODERATOR_WARN: { verb: 'memberikan peringatan moderator kepada', category: 'moderation', kind: 'automod_block' },
  MESSAGE_DELETED: { verb: 'menghapus pesan dari', category: 'moderation', kind: 'role_delete' },
  MESSAGE_REPORTED: { verb: 'melaporkan pesan', category: 'moderation', kind: 'automod_block' },
  REPORT_RESOLVED: { verb: 'menindaklanjuti laporan untuk', category: 'moderation', kind: 'member_unban' },
  RAID_ALERT: { verb: 'mendeteksi lonjakan join (Anti-Raid) pada', category: 'moderation', kind: 'automod_block' },
  INVITES_PAUSED: { verb: 'menjeda undangan pada', category: 'moderation', kind: 'invite_revoke' },
  INVITES_RESUMED: { verb: 'mengaktifkan kembali undangan pada', category: 'moderation', kind: 'invite_create' },
  SSO_JIT_JOIN: { verb: 'bergabung otomatis via SSO pada', category: 'server', kind: 'member_join' },
  MEMBER_JOIN_INVITE: { verb: 'bergabung melalui kode undangan', category: 'invites', kind: 'member_join' },
  MEMBER_ONBOARDED: { verb: 'menyelesaikan orientasi di', category: 'server', kind: 'member_join' },
  AUTOMOD_BLOCK: { verb: 'memblokir pesan (AutoMod) dari', category: 'moderation', kind: 'automod_block' },
  INVITE_CREATE: { verb: 'membuat tautan undangan', category: 'invites', kind: 'invite_create' },
  INVITE_REVOKE: { verb: 'mencabut tautan undangan', category: 'invites', kind: 'invite_revoke' },
  INVITE_PRIMARY_REGENERATED: { verb: 'mengatur ulang tautan undangan utama', category: 'invites', kind: 'invite_create' },
  EMOJI_CREATED: { verb: 'menambahkan emoji kustom', category: 'expressions', kind: 'emoji_create' },
  EMOJI_UPDATED: { verb: 'memperbarui emoji kustom', category: 'expressions', kind: 'emoji_create' },
  EMOJI_DELETED: { verb: 'menghapus emoji kustom', category: 'expressions', kind: 'emoji_delete' },
  STICKER_CREATED: { verb: 'menambahkan stiker kustom', category: 'expressions', kind: 'sticker_create' },
  STICKER_UPDATED: { verb: 'memperbarui stiker kustom', category: 'expressions', kind: 'sticker_create' },
  STICKER_DELETED: { verb: 'menghapus stiker kustom', category: 'expressions', kind: 'sticker_delete' },
  SOUND_CREATED: { verb: 'menambahkan efek suara', category: 'expressions', kind: 'sound_create' },
  SOUND_UPDATED: { verb: 'memperbarui efek suara', category: 'expressions', kind: 'sound_create' },
  SOUND_DELETED: { verb: 'menghapus efek suara', category: 'expressions', kind: 'sound_delete' },
  WEBHOOK_CREATED: { verb: 'membuat webhook', category: 'webhooks', kind: 'webhook_event' },
  WEBHOOK_UPDATED: { verb: 'memperbarui webhook', category: 'webhooks', kind: 'webhook_event' },
  WEBHOOK_REGENERATED: { verb: 'mengatur ulang token webhook', category: 'webhooks', kind: 'webhook_event' },
  WEBHOOK_DELETED: { verb: 'menghapus webhook', category: 'webhooks', kind: 'webhook_event' },
  APP_INSTALLED: { verb: 'memasang aplikasi', category: 'apps', kind: 'app_event' },
  APP_UNINSTALLED: { verb: 'menghapus aplikasi', category: 'apps', kind: 'app_event' },
  APP_PERMISSIONS_UPDATED: { verb: 'memperbarui izin aplikasi', category: 'apps', kind: 'app_event' },
  APPLICATION_APPROVED: { verb: 'menyetujui permohonan bergabung', category: 'moderation', kind: 'member_join' },
  APPLICATION_REJECTED: { verb: 'menolak permohonan bergabung', category: 'moderation', kind: 'member_kick' },
  CREATOR_INTEGRATION_CONNECTED: { verb: 'menghubungkan integrasi kreator', category: 'apps', kind: 'integration_event' },
  CREATOR_INTEGRATION_SYNCED: { verb: 'menyinkronkan integrasi kreator', category: 'apps', kind: 'integration_event' },
  CREATOR_INTEGRATION_LIVE_TEST: { verb: 'mengirim siaran uji integrasi', category: 'apps', kind: 'integration_event' },
  CREATOR_INTEGRATION_DISCONNECTED: { verb: 'memutuskan integrasi kreator', category: 'apps', kind: 'integration_event' },
};

function resolveActionDescriptor(action: string): AuditActionDescriptor {
  const key = (action || '').toUpperCase().trim();
  if (AUDIT_ACTION_META[key]) return AUDIT_ACTION_META[key];
  if (key.includes('WEBHOOK')) return { verb: 'mengelola webhook', category: 'webhooks', kind: 'webhook_event' };
  if (key.includes('INTEGRATION')) return { verb: 'mengelola integrasi', category: 'apps', kind: 'integration_event' };
  if (key.includes('APP')) return { verb: 'mengelola aplikasi', category: 'apps', kind: 'app_event' };
  if (key.includes('ROLE')) return { verb: 'mengelola peran', category: 'roles', kind: 'role_update' };
  if (key.includes('CHANNEL')) return { verb: 'mengelola saluran', category: 'channels', kind: 'channel_update' };
  if (key.includes('BAN')) return { verb: 'tindakan pemblokiran', category: 'moderation', kind: 'member_ban' };
  if (key.includes('INVITE')) return { verb: 'mengelola undangan', category: 'invites', kind: 'invite_create' };
  return {
    verb: key ? key.toLowerCase().replace(/_/g, ' ') : 'melakukan tindakan pada',
    category: 'server',
    kind: 'server_update',
  };
}

function getActionIcon(kind: AuditActionDescriptor['kind']) {
  switch (kind) {
    case 'role_create':
    case 'role_update':
      return <Flag className="w-3.5 h-3.5 text-sidebar-primary" />;
    case 'role_delete':
      return <Trash2 className="w-3.5 h-3.5 text-destructive-text" />;
    case 'server_boost':
      return <Zap className="w-3.5 h-3.5 text-warning-text" />;
    case 'server_update':
      return <Settings2 className="w-3.5 h-3.5 text-accent-teal-text" />;
    case 'channel_create':
    case 'channel_update':
      return <Hash className="w-3.5 h-3.5 text-accent-cyan-text" />;
    case 'channel_delete':
      return <Trash2 className="w-3.5 h-3.5 text-destructive-text" />;
    case 'message_pin':
      return <Pin className="w-3.5 h-3.5 text-warning-text" />;
    case 'member_ban':
      return <Ban className="w-3.5 h-3.5 text-destructive" />;
    case 'member_unban':
      return <Shield className="w-3.5 h-3.5 text-success-text" />;
    case 'member_kick':
    case 'automod_block':
      return <UserX className="w-3.5 h-3.5 text-accent-orange-text" />;
    case 'member_role':
      return <KeyRound className="w-3.5 h-3.5 text-accent-teal-text" />;
    case 'member_join':
    case 'invite_create':
    case 'invite_revoke':
      return <UserPlus className="w-3.5 h-3.5 text-accent-teal-text" />;
    case 'sound_create':
    case 'sound_delete':
      return <Music className="w-3.5 h-3.5 text-accent-teal-text" />;
    case 'emoji_create':
    case 'emoji_delete':
    case 'sticker_create':
    case 'sticker_delete':
      return <Smile className="w-3.5 h-3.5 text-sidebar-primary" />;
    case 'webhook_event':
      return <Webhook className="w-3.5 h-3.5 text-accent-cyan-text" />;
    case 'app_event':
      return <Blocks className="w-3.5 h-3.5 text-accent-indigo-text" />;
    case 'integration_event':
      return <Tv className="w-3.5 h-3.5 text-accent-purple-text" />;
    default:
      return <ScrollText className="w-3.5 h-3.5 text-muted-foreground" />;
  }
}

export function AuditLogTab({
  activeColony,
  members = [],
  serverAuditLogs,
  setServerAuditLogs,
  t,
}: AuditLogTabProps) {
  const [selectedUserFilter, setSelectedUserFilter] = useState<string>('all');
  const [selectedActionFilter, setSelectedActionFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [limit, setLimit] = useState<number>(50);
  const [auditError, setAuditError] = useState<string | null>(null);

  const fetchAuditLogs = useCallback(
    async (opts?: { customLimit?: number; silent?: boolean }) => {
      if (!opts?.silent) setIsLoading(true);
      setAuditError(null);
      try {
        const logs = await colonyApi.getAuditLog(activeColony.id, {
          userId: selectedUserFilter,
          action: selectedActionFilter,
          q: searchQuery,
          limit: opts?.customLimit ?? limit,
          offset: 0,
        });
        if (Array.isArray(logs)) {
          setServerAuditLogs(logs);
        }
      } catch (err: any) {
        console.error('Failed to load audit logs:', err);
        setAuditError(err?.message || t('Gagal memuat Log Audit.'));
      } finally {
        if (!opts?.silent) setIsLoading(false);
      }
    },
    [activeColony.id, selectedUserFilter, selectedActionFilter, searchQuery, limit, setServerAuditLogs, t]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchAuditLogs();
    }, searchQuery ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [fetchAuditLogs, searchQuery]);

  useEffect(() => {
    const s = getSocket();
    const handleNewAudit = (entry: any) => {
      if (!entry || (entry.hubId && entry.hubId !== activeColony.id)) return;
      setServerAuditLogs((prev) => [entry, ...prev.filter((p) => p.id !== entry.id)]);
    };
    s.on('COMMUNITY_AUDIT_LOG_ENTRY', handleNewAudit);
    return () => {
      s.off('COMMUNITY_AUDIT_LOG_ENTRY', handleNewAudit);
    };
  }, [activeColony.id, setServerAuditLogs]);

  const userOptions = useMemo(() => {
    const byName = new Map<string, { value: string; label: string }>();
    for (const m of members) {
      if (m?.name) byName.set(m.name.toLowerCase(), { value: m.name, label: m.name });
    }
    for (const log of serverAuditLogs) {
      const name = log?.actorName;
      if (name && !byName.has(name.toLowerCase())) {
        byName.set(name.toLowerCase(), { value: name, label: name });
      }
    }
    return Array.from(byName.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [members, serverAuditLogs]);

  const enrichedLogs = useMemo(() => {
    if (!serverAuditLogs || serverAuditLogs.length === 0) return [];

    return serverAuditLogs.map((log) => {
      const descriptor = resolveActionDescriptor(log.action);
      const parsedDetails =
        typeof log.details === 'object' && log.details !== null
          ? log.details
          : log.details
          ? { info: log.details }
          : {};

      const matchedMember = members.find(
        (m) =>
          (log.actorId && m.id === log.actorId) ||
          (log.actorName && m.name?.toLowerCase() === log.actorName.toLowerCase())
      );

      const cleanTarget =
        !log.targetName || log.targetName === activeColony.id
          ? activeColony.name
          : log.targetName;

      const summaryFields: string[] = Array.isArray((parsedDetails as any).summaryFields)
        ? (parsedDetails as any).summaryFields
        : [];
      const diffSuffix =
        summaryFields.length > 0 ? ` (${summaryFields.slice(0, 3).join(', ')})` : '';

      return {
        id: log.id,
        raw: log,
        actorName: log.actorName || matchedMember?.name || 'Anggota Colony',
        actorId: log.actorId || matchedMember?.id,
        actorAvatar: log.actorAvatar || matchedMember?.avatar || undefined,
        descriptor,
        verb: descriptor.verb,
        targetName: cleanTarget,
        diffSuffix,
        timestamp: log.createdAt
          ? new Date(log.createdAt).toLocaleString('id-ID', {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : t('Baru saja'),
        details: parsedDetails,
      };
    });
  }, [serverAuditLogs, members, activeColony.id, activeColony.name, t]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedLogs.filter((log) => {
      const matchUser =
        selectedUserFilter === 'all' ||
        log.actorName.toLowerCase() === selectedUserFilter.toLowerCase() ||
        log.raw.actorId === selectedUserFilter;

      const matchAction =
        selectedActionFilter === 'all' || log.descriptor.category === selectedActionFilter;

      const matchQuery =
        !q ||
        log.actorName.toLowerCase().includes(q) ||
        log.verb.toLowerCase().includes(q) ||
        log.targetName.toLowerCase().includes(q) ||
        JSON.stringify(log.details).toLowerCase().includes(q);

      return matchUser && matchAction && matchQuery;
    });
  }, [enrichedLogs, selectedUserFilter, selectedActionFilter, searchQuery]);

  const handleExportJson = () => {
    try {
      const blob = new Blob([JSON.stringify(filteredLogs.map((l) => l.raw), null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-log-${activeColony.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(t('Log Audit berhasil diekspor ke JSON.'));
    } catch {
      toast.error(t('Gagal mengekspor Log Audit.'));
    }
  };

  return (
    <div className="space-y-6 w-full">
      <SettingsPageHeader
        title={t('Audit Log')}
        description={t('Catatan aktivitas administratif dan moderasi colony secara realtime.')}
        actions={
          <div className="flex items-end gap-2.5 flex-wrap">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('Cari Log')}
              </span>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('Cari tindakan, aktor, target...')}
                  className="h-8 pl-8 w-44 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('Filter by User')}
              </span>
              <Select value={selectedUserFilter} onValueChange={setSelectedUserFilter}>
                <SettingsSelectTrigger className="w-40 h-8">
                  <SelectValue placeholder={t('All Users')} />
                </SettingsSelectTrigger>
                <SettingsSelectContent>
                  <SelectItem value="all" className="text-xs">
                    {t('All Users')}
                  </SelectItem>
                  {userOptions.map((u) => (
                    <SelectItem key={u.value} value={u.value} className="text-xs">
                      {u.label}
                    </SelectItem>
                  ))}
                </SettingsSelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('Filter by Action')}
              </span>
              <Select value={selectedActionFilter} onValueChange={setSelectedActionFilter}>
                <SettingsSelectTrigger className="w-44 h-8">
                  <SelectValue placeholder={t('All Actions')} />
                </SettingsSelectTrigger>
                <SettingsSelectContent>
                  <SelectItem value="all" className="text-xs">
                    {t('All Actions')}
                  </SelectItem>
                  <SelectItem value="server" className="text-xs">
                    {t('Colony Settings')}
                  </SelectItem>
                  <SelectItem value="roles" className="text-xs">
                    {t('Roles & Permissions')}
                  </SelectItem>
                  <SelectItem value="moderation" className="text-xs">
                    {t('Bans & Moderation')}
                  </SelectItem>
                  <SelectItem value="channels" className="text-xs">
                    {t('Channels')}
                  </SelectItem>
                  <SelectItem value="expressions" className="text-xs">
                    {t('Expressions & Sounds')}
                  </SelectItem>
                  <SelectItem value="invites" className="text-xs">
                    {t('Invites')}
                  </SelectItem>
                  <SelectItem value="webhooks" className="text-xs">
                    {t('Webhooks')}
                  </SelectItem>
                  <SelectItem value="apps" className="text-xs">
                    {t('Aplikasi & Integrasi')}
                  </SelectItem>
                </SettingsSelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void fetchAuditLogs()}
                disabled={isLoading}
                className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
                title={t('Muat Ulang')}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span className="hidden xl:inline">{t('Refresh')}</span>
              </Button>
              {filteredLogs.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleExportJson}
                  className="h-8 px-2.5 text-xs gap-1.5 cursor-pointer"
                  title={t('Ekspor JSON')}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{t('Ekspor')}</span>
                </Button>
              )}
            </div>
          </div>
        }
      />

      {/* Entry Rows */}
      <div className="space-y-2">
        {auditError ? (
          <SettingsEmptyState
            icon={<Shield className="w-5 h-5 text-destructive" />}
            title={t('Akses Log Audit Dibatasi')}
            description={auditError}
          />
        ) : serverAuditLogs.length === 0 ? (
          <SettingsEmptyState
            icon={<ScrollText className="w-5 h-5" />}
            title={t('Belum ada log aktivitas')}
            description={t(
              'Setiap perubahan penting seperti pembaruan colony, peran anggota, saluran, dan tindakan moderasi akan dicatat di sini.'
            )}
          />
        ) : filteredLogs.length === 0 ? (
          <SettingsEmptyState
            dashed={false}
            description={t('Tidak ada riwayat tindakan yang cocok dengan filter.')}
          />
        ) : (
          filteredLogs.map((log) => {
            const isExpanded = expandedId === log.id;
            const changesList = Array.isArray((log.details as any)?.changes)
              ? ((log.details as any).changes as Array<{
                  field: string;
                  label?: string;
                  oldValue?: any;
                  newValue?: any;
                }>)
              : [];
            const detailEntries = Object.entries(log.details || {}).filter(
              ([k, v]) =>
                k !== 'changes' &&
                k !== 'summaryFields' &&
                v !== undefined &&
                v !== null &&
                v !== ''
            );
            const hasExpandable = changesList.length > 0 || detailEntries.length > 0;

            return (
              <SettingsCard
                key={log.id}
                padding="none"
                interactive={hasExpandable}
                onClick={() => hasExpandable && setExpandedId(isExpanded ? null : log.id)}
                className="overflow-hidden"
              >
                <div className="p-3.5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg border border-border bg-transparent flex items-center justify-center shrink-0">
                      {getActionIcon(log.descriptor.kind)}
                    </div>

                    <CommunityAvatar
                      name={log.actorName}
                      imageUrl={log.actorAvatar}
                      size={28}
                      className="shrink-0"
                    />

                    <div className="min-w-0">
                      <p className="text-xs text-foreground font-medium truncate">
                        <DisplayNameText
                          name={log.actorName}
                          userId={log.actorId}
                          className="font-bold text-foreground"
                        />{' '}
                        <span className="text-muted-foreground">{t(log.verb)}</span>{' '}
                        <span className="font-semibold text-foreground">{log.targetName}</span>
                        {log.diffSuffix && (
                          <span className="text-muted-foreground">{log.diffSuffix}</span>
                        )}
                      </p>
                      <span className="text-[10px] text-muted-foreground block mt-0.5">
                        {log.timestamp}
                      </span>
                    </div>
                  </div>

                  {hasExpandable && (
                    <div className="text-muted-foreground shrink-0 pl-2">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-primary" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </div>
                  )}
                </div>

                {isExpanded && hasExpandable && (
                  <div className="px-4 pb-3.5 pt-2.5 border-t border-border/60 bg-muted/10 text-xs space-y-2 animate-in fade-in-50">
                    {changesList.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                          {t('Perubahan Field')}:
                        </span>
                        {changesList.map((ch, idx) => (
                          <div key={`${ch.field}-${idx}`} className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="text-primary font-semibold">{ch.label || ch.field}:</span>
                            {ch.oldValue !== null && ch.oldValue !== undefined && (
                              <>
                                <span className="text-muted-foreground line-through">
                                  {typeof ch.oldValue === 'object' ? JSON.stringify(ch.oldValue) : String(ch.oldValue)}
                                </span>
                                <span className="text-muted-foreground">→</span>
                              </>
                            )}
                            <span className="text-foreground font-medium">
                              {typeof ch.newValue === 'object' ? JSON.stringify(ch.newValue) : String(ch.newValue)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {detailEntries.length > 0 && (
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                          {t('Audit Entry Details')}:
                        </span>
                        {detailEntries.map(([k, v]) => (
                          <div key={k} className="flex items-start gap-2 text-[11px]">
                            <span className="text-primary shrink-0 font-semibold">{k}:</span>
                            <span className="text-foreground/80 break-all">
                              {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </SettingsCard>
            );
          })
        )}

        {serverAuditLogs.length >= limit && (
          <div className="flex justify-center pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading}
              onClick={() => {
                const nextLimit = limit + 50;
                setLimit(nextLimit);
                void fetchAuditLogs({ customLimit: nextLimit });
              }}
              className="h-8 text-xs cursor-pointer"
            >
              {isLoading ? t('Memuat...') : t('Muat Lebih Banyak')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
