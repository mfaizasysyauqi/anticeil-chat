import type { Dispatch, SetStateAction } from 'react';
import {
  Copy,
  Trash2,
  Check,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import {
  SettingsButton,
  SettingsTableContainer,
  SettingsTable,
  SettingsTableHeader,
  SettingsTableBody,
  SettingsTableRow,
  SettingsTableHead,
  SettingsTableCell,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import type { Colony, CommunityInvite } from '@/features/chat/domain/entities/chat-types';

interface InvitesTableProps {
  activeColony: Colony;
  primaryInviteCode: string;
  copiedCode: string | null;
  isRegenerating: boolean;
  onCopy: (code: string) => void;
  onRegeneratePrimary: () => Promise<void>;
  serverInvites: CommunityInvite[];
  setServerInvites: Dispatch<SetStateAction<CommunityInvite[]>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function InvitesTable({
  activeColony,
  primaryInviteCode,
  copiedCode,
  isRegenerating,
  onCopy,
  onRegeneratePrimary,
  serverInvites,
  setServerInvites,
  t,
}: InvitesTableProps) {
  return (
    <SettingsTableContainer>
      <SettingsTable>
        <SettingsTableHeader>
          <SettingsTableRow className="hover:bg-transparent">
            <SettingsTableHead>{t('INVITER')}</SettingsTableHead>
            <SettingsTableHead>{t('INVITE CODE')}</SettingsTableHead>
            <SettingsTableHead>{t('EXPIRES IN')}</SettingsTableHead>
            <SettingsTableHead>{t('USES')}</SettingsTableHead>
            <SettingsTableHead className="text-right">{t('ACTIONS')}</SettingsTableHead>
          </SettingsTableRow>
        </SettingsTableHeader>
        <SettingsTableBody>
          {/* Primary Colony Invite Row */}
          <SettingsTableRow>
            <SettingsTableCell>
              <div className="flex items-center gap-2.5">
                <div className="size-7 rounded-full border border-primary/60 bg-transparent text-primary flex items-center justify-center text-xs font-bold">
                  ⭐
                </div>
                <span className="font-bold text-foreground text-xs">
                  {activeColony.name} ({t('Colony Link')})
                </span>
              </div>
            </SettingsTableCell>
            <SettingsTableCell className="font-mono font-bold text-foreground">
              {primaryInviteCode || t('Belum tersedia')}
            </SettingsTableCell>
            <SettingsTableCell className="text-muted-foreground">
              {t('Never')}
            </SettingsTableCell>
            <SettingsTableCell className="text-muted-foreground">
              ∞ {t('uses')}
            </SettingsTableCell>
            <SettingsTableCell className="text-right">
              <div className="flex items-center justify-end gap-1">
                {primaryInviteCode && (
                  <SettingsButton
                    size="xs"
                    variant="ghost"
                    onClick={() => onCopy(primaryInviteCode)}
                  >
                    {copiedCode === primaryInviteCode ? (
                      <Check className="w-3.5 h-3.5 text-success" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedCode === primaryInviteCode ? t('Copied') : t('Copy')}
                  </SettingsButton>
                )}
                <SettingsButton
                  size="icon-sm"
                  variant="ghost"
                  disabled={isRegenerating}
                  onClick={onRegeneratePrimary}
                  title={t('Acak ulang kode undangan utama')}
                >
                  {isRegenerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                </SettingsButton>
              </div>
            </SettingsTableCell>
          </SettingsTableRow>

          {/* Custom Created Invites */}
          {serverInvites.map((inv) => (
            <SettingsTableRow key={inv.id}>
              <SettingsTableCell>
                <div className="flex items-center gap-2.5">
                  <CommunityAvatar
                    name={inv.inviterName || t('Member')}
                    size={28}
                  />
                  {inv.inviterName ? (
                    <DisplayNameText
                      name={inv.inviterName}
                      userId={inv.inviterId}
                      className="font-semibold text-foreground text-xs"
                    />
                  ) : (
                    <span className="font-semibold text-foreground text-xs">{t('You')}</span>
                  )}
                </div>
              </SettingsTableCell>
              <SettingsTableCell className="font-mono text-foreground">
                {inv.code}
              </SettingsTableCell>
              <SettingsTableCell className="text-muted-foreground">
                {inv.expiresAt
                  ? new Date(inv.expiresAt).toLocaleDateString()
                  : t('Never')}
              </SettingsTableCell>
              <SettingsTableCell className="text-muted-foreground">
                {inv.uses} / {(inv.maxUses && inv.maxUses > 0) ? inv.maxUses : '∞'} {t('uses')}
              </SettingsTableCell>
              <SettingsTableCell className="text-right">
                <div className="flex items-center justify-end gap-1">
                  <SettingsButton
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => onCopy(inv.code)}
                  >
                    {copiedCode === inv.code ? (
                      <Check className="w-3.5 h-3.5 text-success" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </SettingsButton>
                  <SettingsButton
                    size="icon-sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await colonyApi.revokeInvite(activeColony.id, inv.id);
                        setServerInvites((prev) =>
                          prev.filter((i) => i.id !== inv.id),
                        );
                        toast.success(t('Tautan undangan telah dicabut.'));
                      } catch (err: any) {
                        toast.error(err?.message || t('Gagal mencabut tautan undangan.'));
                      }
                    }}
                    className="hover:text-destructive hover:border-destructive/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </SettingsButton>
                </div>
              </SettingsTableCell>
            </SettingsTableRow>
          ))}
        </SettingsTableBody>
      </SettingsTable>
    </SettingsTableContainer>
  );
}
