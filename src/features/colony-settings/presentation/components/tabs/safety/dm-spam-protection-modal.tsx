import { MessageSquare } from 'lucide-react';
import { SettingsButton } from '@/shared/ui/settings-ui';
import { Switch } from '@/shared/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import type { SafetyModalsProps } from '@/features/colony-settings/presentation/components/tabs/safety/safety-modal-types';

type DmSpamProtectionModalProps = Pick<SafetyModalsProps, 'activeModal' | 'onCloseModal' | 'isSaving' | 'onSaveSettings' | 'dmSpamProtection' | 'setDmSpamProtection' | 't'>;

export function DmSpamProtectionModal({
  activeModal,
  onCloseModal,
  isSaving,
  onSaveSettings,
  dmSpamProtection,
  setDmSpamProtection,
  t,
}: DmSpamProtectionModalProps) {
  return (
    <Dialog open={activeModal === 'dm'} onOpenChange={(open) => !open && onCloseModal()}>
      <DialogContent size="md" className="bg-background border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-success">
            <MessageSquare className="w-4 h-4" />
            <span>{t('DM and Spam Protection')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Cegah spam pesan, link jebakan, dan konten eksplisit yang menyasar anggota colony.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 divide-y divide-border/50 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
          <div className="flex items-center justify-between gap-3 pt-2">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Scan direct messages for explicit media')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Pindai gambar atau video eksplisit dalam obrolan sesama anggota colony.')}
              </span>
            </div>
            <Switch
              checked={dmSpamProtection.filterExplicitMedia}
              onCheckedChange={(val) => setDmSpamProtection((p) => ({ ...p, filterExplicitMedia: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Block messages containing known spam phrases')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Blokir pesan yang cocok dengan database spam dan penipuan phishing.')}
              </span>
            </div>
            <Switch
              checked={dmSpamProtection.blockKnownSpam}
              onCheckedChange={(val) => setDmSpamProtection((p) => ({ ...p, blockKnownSpam: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Rate limit rapid messages from new members')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Terapkan cooldown pesan otomatis untuk anggota baru (di bawah 10 menit bergabung).')}
              </span>
            </div>
            <Switch
              checked={dmSpamProtection.rateLimitNewMembers}
              onCheckedChange={(val) => setDmSpamProtection((p) => ({ ...p, rateLimitNewMembers: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Warn members before opening unverified links')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Tampilkan popup peringatan keamanan saat pengguna mengklik link di luar domain resmi.')}
              </span>
            </div>
            <Switch
              checked={dmSpamProtection.warnUnverifiedLinks}
              onCheckedChange={(val) => setDmSpamProtection((p) => ({ ...p, warnUnverifiedLinks: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Filter suspicious invite links in chat')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Cegah anggota mempromosikan atau mengirim link invite colony lain tanpa izin.')}
              </span>
            </div>
            <Switch
              checked={dmSpamProtection.filterInvites}
              onCheckedChange={(val) => setDmSpamProtection((p) => ({ ...p, filterInvites: val }))}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <SettingsButton variant="ghost" onClick={onCloseModal}>
            {t('Batal')}
          </SettingsButton>
          <SettingsButton
            variant="primary"
            onClick={() => onSaveSettings('DM and Spam Protection')}
            disabled={isSaving}
          >
            {isSaving ? t('Menyimpan...') : t('Simpan')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
