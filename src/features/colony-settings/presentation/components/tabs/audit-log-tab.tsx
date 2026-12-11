import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { ScrollText, Shield } from 'lucide-react';
import { SettingsPageHeader, SettingsEmptyState } from '@/shared/ui/settings-ui';
import { Button } from '@/shared/ui/button';
import { getSocket } from '@/core/providers/socket-provider';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import type { Colony, CommunityAuditEntry, ColonyMember } from '@/features/chat/domain/entities/chat-types';
import { toast } from 'sonner';
import { AuditLogToolbar } from '@/features/colony-settings/presentation/components/tabs/audit-log/audit-log-toolbar';
import { AuditLogEntryRow } from '@/features/colony-settings/presentation/components/tabs/audit-log/audit-log-entry-row';
import { resolveActionDescriptor } from '@/features/colony-settings/presentation/components/tabs/audit-log/audit-action-meta';

interface AuditLogTabProps {
  activeColony: Colony;
  members?: ColonyMember[];
  serverAuditLogs: CommunityAuditEntry[];
  setServerAuditLogs: React.Dispatch<React.SetStateAction<CommunityAuditEntry[]>>;
  t: (key: string, params?: Record<string, any>) => string;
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
          <AuditLogToolbar
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            selectedUserFilter={selectedUserFilter}
            setSelectedUserFilter={setSelectedUserFilter}
            selectedActionFilter={selectedActionFilter}
            setSelectedActionFilter={setSelectedActionFilter}
            userOptions={userOptions}
            isLoading={isLoading}
            hasFilteredLogs={filteredLogs.length > 0}
            onRefresh={() => void fetchAuditLogs()}
            onExport={handleExportJson}
            t={t}
          />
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
          filteredLogs.map((log) => (
            <AuditLogEntryRow
              key={log.id}
              log={log}
              isExpanded={expandedId === log.id}
              onToggle={() => setExpandedId(expandedId === log.id ? null : log.id)}
              t={t}
            />
          ))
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
