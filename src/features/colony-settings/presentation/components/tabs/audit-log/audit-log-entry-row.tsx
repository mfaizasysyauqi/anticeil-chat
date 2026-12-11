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
  Blocks,
  Tv,
} from 'lucide-react';
import { SettingsCard } from '@/shared/ui/settings-ui';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { AuditActionDescriptor, EnrichedAuditLog } from '@/features/colony-settings/presentation/components/tabs/audit-log/audit-log-types';

interface AuditLogEntryRowProps {
  log: EnrichedAuditLog;
  isExpanded: boolean;
  onToggle: () => void;
  t: (key: string, params?: Record<string, any>) => string;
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

export function AuditLogEntryRow({ log, isExpanded, onToggle, t }: AuditLogEntryRowProps) {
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
      padding="none"
      interactive={hasExpandable}
      onClick={() => hasExpandable && onToggle()}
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
            <span className="text-xss text-muted-foreground block mt-0.5">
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
              <span className="text-xss font-bold uppercase tracking-wider text-muted-foreground block">
                {t('Perubahan Field')}:
              </span>
              {changesList.map((ch, idx) => (
                <div key={`${ch.field}-${idx}`} className="flex flex-wrap items-center gap-1.5 text-2xs">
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
              <span className="text-xss font-bold uppercase tracking-wider text-muted-foreground block">
                {t('Audit Entry Details')}:
              </span>
              {detailEntries.map(([k, v]) => (
                <div key={k} className="flex items-start gap-2 text-2xs">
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
}
