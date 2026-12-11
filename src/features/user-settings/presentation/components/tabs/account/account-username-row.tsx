import type { FormEvent } from 'react';
import { Clock, Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { cn, formatUsername } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { formatCooldownLabel } from '@/features/user-settings/presentation/components/tabs/account/account-cooldown';

interface AccountUsernameRowProps {
  onSaveUsername: (username: string) => Promise<void> | void;
  isSavingUsername: boolean;
  effectiveIdentity: Record<string, any>;
  suggestedUsername: string;
  usernameAvail: { status: string; message: string; checking?: boolean } | null;
  isUsernameCooldownActive: boolean;
  usernameCooldownEndIso: string | null;
  canRevertUsername: boolean;
  previousUsername: string | null;
  heldUsernames: Array<{ username: string; heldUntil: string; canRevert?: boolean }>;
  isEditingUsername: boolean;
  setIsEditingUsername: (v: boolean) => void;
  editUsernameInput: string;
  setEditUsernameInput: (v: string) => void;
}

export function AccountUsernameRow({
  onSaveUsername,
  isSavingUsername,
  effectiveIdentity,
  suggestedUsername,
  usernameAvail,
  isUsernameCooldownActive,
  usernameCooldownEndIso,
  canRevertUsername,
  previousUsername,
  heldUsernames,
  isEditingUsername,
  setIsEditingUsername,
  editUsernameInput,
  setEditUsernameInput,
}: AccountUsernameRowProps) {
  const { t } = useTranslation();

  const handleUsernameSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = editUsernameInput.trim().replace(/^@+/, '').toLowerCase();
    if (!clean || clean === effectiveIdentity?.username) return;
    try {
      await onSaveUsername(clean);
      setIsEditingUsername(false);
    } catch {}
  };

  return (
    <>
      <div className="p-4 flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 flex-wrap">
            <span>{t('Username')}</span>
            {isUsernameCooldownActive && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-warning/15 text-warning-text text-xss font-semibold normal-case">
                <Clock className="w-2.5 h-2.5" />
                {t('Masa tunggu 14 hari')}
              </span>
            )}
          </div>
          <div className="text-xs font-mono font-semibold text-foreground">
            {formatUsername(effectiveIdentity?.username || suggestedUsername)}
          </div>
          {(isUsernameCooldownActive || heldUsernames.length > 0) && (
            <div className="text-2xs text-muted-foreground space-y-1 pt-0.5">
              {isUsernameCooldownActive && (
                <div>
                  {t('Ganti ke username baru tersedia dalam {{remaining}}.', {
                    remaining: formatCooldownLabel(usernameCooldownEndIso),
                  })}
                </div>
              )}
              {heldUsernames.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span>
                    {t('Ditahan 14 hari (aman dari orang lain):')}{' '}
                    <span className="font-mono text-foreground">
                      {heldUsernames.map((h) => formatUsername(h.username)).join(', ')}
                    </span>
                  </span>
                  {canRevertUsername && previousUsername && (
                    <button
                      type="button"
                      disabled={isSavingUsername}
                      onClick={async () => {
                        try {
                          await onSaveUsername(previousUsername);
                          setIsEditingUsername(false);
                        } catch {}
                      }}
                      className="inline-flex items-center gap-1 text-primary hover:underline font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t('Kembalikan ke {{handle}}', { handle: formatUsername(previousUsername) })}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => setIsEditingUsername(!isEditingUsername)}
          className="h-8 text-xs font-semibold px-3.5 cursor-pointer shrink-0"
        >
          {isEditingUsername ? t('Batal') : t('Edit')}
        </Button>
      </div>

      {isEditingUsername && (
        <form onSubmit={handleUsernameSubmit} className="p-4 bg-muted/20 space-y-3">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-mono">@</span>
            <Input
              value={editUsernameInput}
              onChange={(e) =>
                setEditUsernameInput(
                  e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''),
                )
              }
              placeholder="username_anda"
              disabled={isUsernameCooldownActive && !canRevertUsername}
              maxLength={32}
              className="pl-7 text-xs font-mono h-9 bg-input border-border text-foreground"
              autoFocus
            />
          </div>
          {usernameAvail && (
            <div
              className={cn(
                'text-2xs font-medium flex items-center gap-1.5',
                usernameAvail.status === 'available' || usernameAvail.status === 'revert_available'
                  ? 'text-success-text'
                  : usernameAvail.status === 'checking'
                    ? 'text-muted-foreground'
                    : 'text-destructive-text',
              )}
            >
              {usernameAvail.checking && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>{usernameAvail.message}</span>
            </div>
          )}
          {isUsernameCooldownActive && (
            <div className="p-2.5 rounded-lg bg-warning/10 border border-warning/25 text-2xs text-warning-text leading-relaxed">
              {canRevertUsername && previousUsername
                ? t(
                    'Username baru dapat dibuat setelah {{remaining}}. Selama periode penahanan 14 hari, Anda hanya dapat langsung mengembalikan ke {{handle}} (setelah dikembalikan, tunggu 14 hari dari perubahan terakhir).',
                    {
                      remaining: formatCooldownLabel(usernameCooldownEndIso),
                      handle: formatUsername(previousUsername),
                    },
                  )
                : t(
                    'Masa tunggu 14 hari Username sedang aktif. Anda dapat mengganti username lagi dalam {{remaining}}.',
                    { remaining: formatCooldownLabel(usernameCooldownEndIso) },
                  )}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xss text-muted-foreground">
              {t('3-32 karakter (a-z, 0-9, _). Username lama ditahan 14 hari sebelum dilepas ke publik.')}
            </span>
            <Button
              type="submit"
              size="sm"
              disabled={
                isSavingUsername ||
                !editUsernameInput.trim() ||
                editUsernameInput.trim() === (effectiveIdentity?.username || suggestedUsername) ||
                (isUsernameCooldownActive &&
                  (!canRevertUsername || editUsernameInput.trim() !== previousUsername)) ||
                usernameAvail?.status === 'taken' ||
                usernameAvail?.status === 'held' ||
                usernameAvail?.status === 'held_locked' ||
                usernameAvail?.status === 'invalid'
              }
              variant="teal"
              className="h-8 text-xs font-bold shrink-0"
            >
              {isSavingUsername ? t('Menyimpan...') : t('Simpan')}
            </Button>
          </div>
        </form>
      )}
    </>
  );
}
