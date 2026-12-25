import type { FormEvent } from 'react';
import { Clock, RotateCcw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { useTranslation } from '@/core/i18n/index';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { formatCooldownLabel } from '@/shared/ui/user-settings/tabs/account/account-cooldown.ts';

const DISPLAY_NAME_MAX_LENGTH = 32;

interface AccountDisplayNameRowProps {
  currentUserId?: string;
  currentUserName: string;
  onSaveDisplayName: (name: string) => Promise<void> | void;
  isSavingDisplayName: boolean;
  isDisplayNameCooldownActive: boolean;
  displayNameCooldownEndIso: string | null;
  canRevertDisplayName: boolean;
  previousDisplayName: string | null;
  isEditingDisplayName: boolean;
  setIsEditingDisplayName: (v: boolean) => void;
  editDisplayNameInput: string;
  setEditDisplayNameInput: (v: string) => void;
}

export function AccountDisplayNameRow({
  currentUserId,
  currentUserName,
  onSaveDisplayName,
  isSavingDisplayName,
  isDisplayNameCooldownActive,
  displayNameCooldownEndIso,
  canRevertDisplayName,
  previousDisplayName,
  isEditingDisplayName,
  setIsEditingDisplayName,
  editDisplayNameInput,
  setEditDisplayNameInput,
}: AccountDisplayNameRowProps) {
  const { t } = useTranslation();

  const handleDisplayNameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = editDisplayNameInput.trim();
    if (!clean || clean === currentUserName) return;
    try {
      await onSaveDisplayName(clean);
      setIsEditingDisplayName(false);
    } catch {}
  };

  return (
    <>
      <div className="p-4 flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-2xs font-bold label-caps text-muted-foreground flex items-center gap-2 flex-wrap">
            <span>{t('Display Name')}</span>
            {isDisplayNameCooldownActive && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-warning/15 text-warning-text text-xss font-semibold normal-case">
                <Clock className="size-2.5" />
                {t('Masa tunggu 14 hari')}
              </span>
            )}
          </div>
          <DisplayNameText as="div" name={currentUserName} userId={currentUserId} className="text-xs font-semibold text-foreground" />
          {isDisplayNameCooldownActive && (
            <div className="text-2xs text-muted-foreground flex items-center gap-2 flex-wrap">
              <span>
                {t('Dapat diubah ke nama baru dalam {{remaining}}.', {
                  remaining: formatCooldownLabel(displayNameCooldownEndIso),
                })}
              </span>
              {canRevertDisplayName && previousDisplayName && (
                <button
                  type="button"
                  disabled={isSavingDisplayName}
                  onClick={async () => {
                    try {
                      await onSaveDisplayName(previousDisplayName);
                      setIsEditingDisplayName(false);
                    } catch {}
                  }}
                  className="inline-flex items-center gap-1 text-primary hover:underline font-semibold cursor-pointer"
                >
                  <RotateCcw className="size-3" />
                  <span>{t('Kembalikan ke "{{name}}"', { name: previousDisplayName })}</span>
                </button>
              )}
            </div>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => setIsEditingDisplayName(!isEditingDisplayName)}
          className="h-8 text-xs font-semibold px-3.5 cursor-pointer shrink-0"
        >
          {isEditingDisplayName ? t('Batal') : t('Edit')}
        </Button>
      </div>

      {isEditingDisplayName && (
        <form onSubmit={handleDisplayNameSubmit} className="p-4 bg-muted/20 space-y-3">
          <Input
            value={editDisplayNameInput}
            onChange={(e) => setEditDisplayNameInput(e.target.value)}
            placeholder={t('Nama Lengkap')}
            disabled={isDisplayNameCooldownActive && !canRevertDisplayName}
            maxLength={DISPLAY_NAME_MAX_LENGTH}
            className="text-xs h-9 bg-input border-border text-foreground"
            autoFocus
          />
          <div className="flex justify-end">
            <span className="text-xss text-muted-foreground tabular-nums">
              {editDisplayNameInput.length}/{DISPLAY_NAME_MAX_LENGTH}
            </span>
          </div>
          {isDisplayNameCooldownActive && (
            <div className="p-2.5 rounded-lg bg-warning/10 border border-warning/25 text-2xs text-warning-text leading-relaxed">
              {canRevertDisplayName && previousDisplayName
                ? t(
                    'Nama tampilan baru saja diubah. Selama 14 hari ke depan Anda hanya dapat mengembalikannya ke "{{name}}" (setelah dikembalikan, tunggu 14 hari dari perubahan terakhir).',
                    { name: previousDisplayName },
                  )
                : t(
                    'Masa tunggu 14 hari Nama Tampilan aktif. Anda dapat mengubahnya lagi dalam {{remaining}}.',
                    { remaining: formatCooldownLabel(displayNameCooldownEndIso) },
                  )}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xss text-muted-foreground">
              {t('Nama Tampilan mengikuti cooldown 14 hari sendiri (terpisah dari Username).')}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setIsEditingDisplayName(false)}
                className="h-8 text-xs font-semibold"
              >
                {t('Batal')}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  isSavingDisplayName ||
                  !editDisplayNameInput.trim() ||
                  editDisplayNameInput.trim() === currentUserName ||
                  (isDisplayNameCooldownActive &&
                    (!canRevertDisplayName ||
                      editDisplayNameInput.trim() !== previousDisplayName))
                }
                className="h-8 text-xs font-bold bg-sidebar-primary hover:bg-sidebar-primary/90 text-sidebar-primary-foreground"
              >
                {isSavingDisplayName ? t('Menyimpan...') : t('Simpan')}
              </Button>
            </div>
          </div>
        </form>
      )}
    </>
  );
}
