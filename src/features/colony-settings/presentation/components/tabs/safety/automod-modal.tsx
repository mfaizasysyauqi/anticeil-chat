import { Bot, Plus, Trash2 } from 'lucide-react';
import { SettingsBadge, SettingsButton, SettingsInput } from '@/shared/ui/settings-ui';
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

type AutoModModalProps = Pick<SafetyModalsProps, 'activeModal' | 'onCloseModal' | 'isSaving' | 'onSaveSettings' | 'autoMod' | 'setAutoMod' | 'newKeywordInput' | 'setNewKeywordInput' | 'onAddKeyword' | 'onRemoveKeyword' | 't'>;

export function AutoModModal({
  activeModal,
  onCloseModal,
  isSaving,
  onSaveSettings,
  autoMod,
  setAutoMod,
  newKeywordInput,
  setNewKeywordInput,
  onAddKeyword,
  onRemoveKeyword,
  t,
}: AutoModModalProps) {
  return (
    <Dialog open={activeModal === 'automod'} onOpenChange={(open) => !open && onCloseModal()}>
      <DialogContent size="md" className="bg-background border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-primary">
            <Bot className="w-4 h-4" />
            <span>{t('AutoMod Rules')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Sistem moderasi otomatis berbasis aturan dan kata kunci untuk menyaring pesan berbahaya.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 divide-y divide-border/50 max-h-[60vh] overflow-y-auto custom-scrollbar pr-1">
          <div className="flex items-center justify-between gap-3 pt-2">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Block commonly flagged words')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Blokir kata-kata kasar dan hinaan yang sering dilaporkan komunitas.')}
              </span>
            </div>
            <Switch
              checked={autoMod.blockFlaggedWords}
              onCheckedChange={(val) => setAutoMod((p) => ({ ...p, blockFlaggedWords: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Block severe profanity and hate speech')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Deteksi otomatis ujaran kebencian, diskriminasi, dan ancaman.')}
              </span>
            </div>
            <Switch
              checked={autoMod.blockSevereProfanity}
              onCheckedChange={(val) => setAutoMod((p) => ({ ...p, blockSevereProfanity: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Block spam content & repeated character flooding')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Cegah pengiriman teks berulang-ulang atau pemanjangan karakter secara masif.')}
              </span>
            </div>
            <Switch
              checked={autoMod.blockSpamRepeated}
              onCheckedChange={(val) => setAutoMod((p) => ({ ...p, blockSpamRepeated: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Block mentions of @everyone by non-admins')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Cegah ping massal yang mengganggu seluruh colony.')}
              </span>
            </div>
            <Switch
              checked={autoMod.blockEveryoneMentions}
              onCheckedChange={(val) => setAutoMod((p) => ({ ...p, blockEveryoneMentions: val }))}
            />
          </div>

          {/* Custom Word Blocklist */}
          <div className="space-y-2 pt-3">
            <span className="text-xs font-semibold text-foreground block">
              {t('Custom Keyword Blocklist')}
            </span>
            <div className="flex items-center gap-2">
              <SettingsInput
                value={newKeywordInput}
                onChange={(e) => setNewKeywordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    onAddKeyword();
                  }
                }}
                placeholder={t('Tambahkan kata yang ingin diblokir...')}
                className="h-8"
              />
              <SettingsButton
                variant="primary"
                onClick={onAddKeyword}
              >
                <Plus className="w-3.5 h-3.5" />
              </SettingsButton>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {autoMod.customBlocklist.map((kw) => (
                <SettingsBadge
                  key={kw}
                  tone="foreground"
                  className="rounded-md px-2 py-0.5 text-2xs"
                >
                  <span>{kw}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveKeyword(kw)}
                    className="text-muted-foreground hover:text-destructive p-0.5 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </SettingsBadge>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <SettingsButton variant="ghost" onClick={onCloseModal}>
            {t('Batal')}
          </SettingsButton>
          <SettingsButton
            variant="primary"
            onClick={() => onSaveSettings('AutoMod')}
            disabled={isSaving}
          >
            {isSaving ? t('Menyimpan...') : t('Simpan')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
