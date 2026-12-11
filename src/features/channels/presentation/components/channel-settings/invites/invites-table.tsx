import { Copy, Check, X } from 'lucide-react';
import {
  SettingsButton,
  SettingsTableContainer,
  SettingsTable,
  SettingsTableHeader,
  SettingsTableBody,
  SettingsTableRow,
  SettingsTableHead,
  SettingsTableCell,
  SettingsTableEmpty,
} from '@/shared/ui/settings-ui';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import type { ColonyInvite } from '@/features/chat/domain/entities/chat-types';

interface InvitesTableProps {
  invites: ColonyInvite[];
  copiedCode: string | null;
  handleCopyInvite: (code: string) => void;
  handleRevoke: (inviteId: string) => void;
  formatRemainingTime: (expiresAt?: string | null) => string;
  t: (key: string, params?: Record<string, any>) => string;
}

export function InvitesTable({
  invites,
  copiedCode,
  handleCopyInvite,
  handleRevoke,
  formatRemainingTime,
  t,
}: InvitesTableProps) {
  return (
    <SettingsTableContainer>
      <SettingsTable>
        <SettingsTableHeader>
          <SettingsTableRow className="hover:bg-transparent">
            <SettingsTableHead>{t('INVITER')}</SettingsTableHead>
            <SettingsTableHead>{t('INVITE CODE')}</SettingsTableHead>
            <SettingsTableHead>{t('USES')}</SettingsTableHead>
            <SettingsTableHead>{t('EXPIRES')}</SettingsTableHead>
            <SettingsTableHead>{t('ROLES')}</SettingsTableHead>
            <SettingsTableHead className="text-right w-12" />
          </SettingsTableRow>
        </SettingsTableHeader>
        <SettingsTableBody>
          {invites.length === 0 ? (
            <SettingsTableEmpty colSpan={6}>
              {t('Belum ada tautan undangan aktif. Klik "create one." di atas untuk membuat tautan baru.')}
            </SettingsTableEmpty>
          ) : (
            invites.map((inv) => (
              <SettingsTableRow key={inv.id} className="group">
                <SettingsTableCell>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CommunityAvatar
                      name={inv.inviterName || t('User')}
                      size={24}
                      className="shrink-0"
                    />
                    <span className="font-semibold text-foreground text-xs truncate max-w-[140px]">
                      {inv.inviterName || t('User')}
                    </span>
                  </div>
                </SettingsTableCell>

                <SettingsTableCell>
                  <button
                    type="button"
                    onClick={() => handleCopyInvite(inv.code)}
                    className="font-mono text-xs text-foreground hover:text-primary transition-colors flex items-center gap-1.5 cursor-pointer group/code"
                    title={t('Salin Tautan Undangan')}
                  >
                    <span className="font-medium">{inv.code}</span>
                    {copiedCode === inv.code ? (
                      <Check className="w-3.5 h-3.5 text-success" />
                    ) : (
                      <Copy className="w-3 h-3 opacity-0 group-hover/code:opacity-100 text-muted-foreground transition-opacity" />
                    )}
                  </button>
                </SettingsTableCell>

                <SettingsTableCell className="text-muted-foreground font-mono">
                  {inv.uses} / {(inv.maxUses && inv.maxUses > 0) ? inv.maxUses : '∞'}
                </SettingsTableCell>

                <SettingsTableCell className="text-muted-foreground font-mono">
                  {formatRemainingTime(inv.expiresAt)}
                </SettingsTableCell>

                <SettingsTableCell className="text-muted-foreground">
                  <span className="text-xs text-muted-foreground">@everyone</span>
                </SettingsTableCell>

                <SettingsTableCell className="text-right">
                  <SettingsButton
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleRevoke(inv.id)}
                    className="hover:text-destructive hover:border-destructive/40 opacity-70 group-hover:opacity-100"
                    title={t('Batalkan Undangan (Revoke)')}
                  >
                    <X className="w-3.5 h-3.5" />
                  </SettingsButton>
                </SettingsTableCell>
              </SettingsTableRow>
            ))
          )}
        </SettingsTableBody>
      </SettingsTable>
    </SettingsTableContainer>
  );
}
