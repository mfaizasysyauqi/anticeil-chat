import React from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  ShieldAlert,
} from 'lucide-react';
import {
  SettingsButton,
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsFormDropdown,
} from '@/shared/ui/settings-ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog';
import type { ColonyMember } from '@/features/chat/domain/entities/chat-types';

interface BanMemberDialogProps {
  isBanDialogOpen: boolean;
  setIsBanDialogOpen: Dispatch<SetStateAction<boolean>>;
  members: ColonyMember[];
  selectedMemberId: string;
  setSelectedMemberId: Dispatch<SetStateAction<string>>;
  customUserId: string;
  setCustomUserId: Dispatch<SetStateAction<string>>;
  customUserName: string;
  setCustomUserName: Dispatch<SetStateAction<string>>;
  banReason: string;
  setBanReason: Dispatch<SetStateAction<string>>;
  deleteMessageDays: string;
  setDeleteMessageDays: Dispatch<SetStateAction<string>>;
  isSubmitting: boolean;
  banReasons: string[];
  onSubmit: (e: React.FormEvent) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function BanMemberDialog({
  isBanDialogOpen,
  setIsBanDialogOpen,
  members,
  selectedMemberId,
  setSelectedMemberId,
  customUserId,
  setCustomUserId,
  customUserName,
  setCustomUserName,
  banReason,
  setBanReason,
  deleteMessageDays,
  setDeleteMessageDays,
  isSubmitting,
  banReasons,
  onSubmit,
  t,
}: BanMemberDialogProps) {
  return (
    <Dialog open={isBanDialogOpen} onOpenChange={setIsBanDialogOpen}>
      <DialogContent size="md" className="bg-background border border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <ShieldAlert className="w-4 h-4 text-destructive" />
            <span>{t('Blokir Pengguna dari Colony')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Pengguna yang diblokir akan dikeluarkan dari colony dan tidak dapat bergabung kembali melalui undangan.')}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4 pt-2">
          <SettingsFormDropdown
            label={t('Pilih Anggota')}
            value={selectedMemberId}
            onChange={(val) => setSelectedMemberId(val)}
            placeholder={t('-- Pilih anggota colony --')}
            options={[
              { value: '', label: t('-- Pilih anggota colony --') },
              ...members.map((m) => ({
                value: m.id,
                label: `${m.name} (${m.id})`,
              })),
              { value: 'custom', label: t('+ Masukkan ID kustom') },
            ]}
          />

          {selectedMemberId === 'custom' && (
            <SettingsCard padding="sm" className="space-y-3">
              <SettingsField label={t('User ID')}>
                <SettingsInput
                  value={customUserId}
                  onChange={(e) => setCustomUserId(e.target.value)}
                  placeholder={t('mis. user_12345')}
                  className="h-8"
                  required
                />
              </SettingsField>
              <SettingsField label={t('Username')}>
                <SettingsInput
                  value={customUserName}
                  onChange={(e) => setCustomUserName(e.target.value)}
                  placeholder={t('mis. toxic_user')}
                  className="h-8"
                />
              </SettingsField>
            </SettingsCard>
          )}

          <div className="space-y-2">
            <SettingsFormDropdown
              label={t('Alasan Pemblokiran')}
              value={banReason}
              onChange={(val) => setBanReason(val)}
              options={banReasons.map((r) => ({
                value: r,
                label: r,
              }))}
            />
            <SettingsInput
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder={t('Alasan spesifik...')}
              className="h-8"
            />
          </div>

          <SettingsFormDropdown
            label={t('Hapus Riwayat Pesan')}
            value={deleteMessageDays}
            onChange={(val) => setDeleteMessageDays(val)}
            options={[
              { value: '0', label: t('Jangan hapus pesan') },
              { value: '1', label: t('24 jam terakhir') },
              { value: '7', label: t('7 hari terakhir') },
            ]}
          />

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border/60">
            <SettingsButton
              variant="ghost"
              onClick={() => setIsBanDialogOpen(false)}
            >
              {t('Batal')}
            </SettingsButton>
            <SettingsButton
              type="submit"
              variant="destructive"
              disabled={isSubmitting}
            >
              {isSubmitting ? t('Memblokir...') : t('Konfirmasi Blokir')}
            </SettingsButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
