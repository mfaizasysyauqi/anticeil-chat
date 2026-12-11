import React from 'react';
import { Clock, Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { cn, formatUsername } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { formatCooldownLabel } from './account-cooldown';
import { AccountContactRows } from './account-contact-rows';

export interface AccountInfoSectionProps {
  currentUser: any;
  currentUserName: string;
  onSaveDisplayName: (name: string) => Promise<void> | void;
  isSavingDisplayName: boolean;
  onSaveUsername: (username: string) => Promise<void> | void;
  isSavingUsername: boolean;
  effectiveIdentity: Record<string, any>;
  suggestedUsername: string;
  usernameAvail: { status: string; message: string; checking?: boolean } | null;
  isDisplayNameCooldownActive: boolean;
  displayNameCooldownEndIso: string | null;
  canRevertDisplayName: boolean;
  previousDisplayName: string | null;
  isUsernameCooldownActive: boolean;
  usernameCooldownEndIso: string | null;
  canRevertUsername: boolean;
  previousUsername: string | null;
  heldUsernames: Array<{ username: string; heldUntil: string; canRevert?: boolean }>;
  isEditingDisplayName: boolean;
  setIsEditingDisplayName: (v: boolean) => void;
  editDisplayNameInput: string;
  setEditDisplayNameInput: (v: string) => void;
  isEditingUsername: boolean;
  setIsEditingUsername: (v: boolean) => void;
  editUsernameInput: string;
  setEditUsernameInput: (v: string) => void;
  isEmailRevealed: boolean;
  setIsEmailRevealed: (v: boolean) => void;
  isPhoneRevealed: boolean;
  setIsPhoneRevealed: (v: boolean) => void;
  isEditingEmail: boolean;
  setIsEditingEmail: (v: boolean) => void;
  editEmailInput: string;
  setEditEmailInput: (v: string) => void;
  emailPasswordInput: string;
  setEmailPasswordInput: (v: string) => void;
  isSavingEmail: boolean;
  setIsSavingEmail: (v: boolean) => void;
  isEditingPhone: boolean;
  setIsEditingPhone: (v: boolean) => void;
  editPhoneInput: string;
  setEditPhoneInput: (v: string) => void;
  isSavingPhone: boolean;
  setIsSavingPhone: (v: boolean) => void;
  maskedEmail: string;
  maskedPhone: string;
}

export function AccountInfoSection({
  currentUser,
  currentUserName,
  onSaveDisplayName,
  isSavingDisplayName,
  onSaveUsername,
  isSavingUsername,
  effectiveIdentity,
  suggestedUsername,
  usernameAvail,
  isDisplayNameCooldownActive,
  displayNameCooldownEndIso,
  canRevertDisplayName,
  previousDisplayName,
  isUsernameCooldownActive,
  usernameCooldownEndIso,
  canRevertUsername,
  previousUsername,
  heldUsernames,
  isEditingDisplayName,
  setIsEditingDisplayName,
  editDisplayNameInput,
  setEditDisplayNameInput,
  isEditingUsername,
  setIsEditingUsername,
  editUsernameInput,
  setEditUsernameInput,
  isEmailRevealed,
  setIsEmailRevealed,
  isPhoneRevealed,
  setIsPhoneRevealed,
  isEditingEmail,
  setIsEditingEmail,
  editEmailInput,
  setEditEmailInput,
  emailPasswordInput,
  setEmailPasswordInput,
  isSavingEmail,
  setIsSavingEmail,
  isEditingPhone,
  setIsEditingPhone,
  editPhoneInput,
  setEditPhoneInput,
  isSavingPhone,
  setIsSavingPhone,
  maskedEmail,
  maskedPhone,
}: AccountInfoSectionProps) {
  const { t } = useTranslation();

  const handleDisplayNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editDisplayNameInput.trim();
    if (!clean || clean === currentUserName) return;
    try {
      await onSaveDisplayName(clean);
      setIsEditingDisplayName(false);
    } catch {}
  };

  const handleUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editUsernameInput.trim().replace(/^@+/, '').toLowerCase();
    if (!clean || clean === effectiveIdentity?.username) return;
    try {
      await onSaveUsername(clean);
      setIsEditingUsername(false);
    } catch {}
  };

  return (
    <div id="account-info" className="space-y-3 scroll-mt-4">
      <h3 className="text-sm font-bold text-foreground">
        {t('Account Info')}
      </h3>

      <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
        {/* Display Name row */}
        <div className="p-4 flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 flex-wrap">
              <span>{t('Display Name')}</span>
              {isDisplayNameCooldownActive && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-warning/15 text-warning-text text-xss font-semibold normal-case">
                  <Clock className="w-2.5 h-2.5" />
                  {t('Masa tunggu 14 hari')}
                </span>
              )}
            </div>
            <DisplayNameText as="div" name={currentUserName} userId={currentUser?.id} className="text-xs font-semibold text-foreground" />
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
                    <RotateCcw className="w-3 h-3" />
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
              maxLength={64}
              className="text-xs h-9 bg-input border-border text-foreground"
              autoFocus
            />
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

        {/* Username row */}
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

        <AccountContactRows
          currentUser={currentUser}
          isEmailRevealed={isEmailRevealed}
          setIsEmailRevealed={setIsEmailRevealed}
          isPhoneRevealed={isPhoneRevealed}
          setIsPhoneRevealed={setIsPhoneRevealed}
          isEditingEmail={isEditingEmail}
          setIsEditingEmail={setIsEditingEmail}
          editEmailInput={editEmailInput}
          setEditEmailInput={setEditEmailInput}
          emailPasswordInput={emailPasswordInput}
          setEmailPasswordInput={setEmailPasswordInput}
          isSavingEmail={isSavingEmail}
          setIsSavingEmail={setIsSavingEmail}
          isEditingPhone={isEditingPhone}
          setIsEditingPhone={setIsEditingPhone}
          editPhoneInput={editPhoneInput}
          setEditPhoneInput={setEditPhoneInput}
          isSavingPhone={isSavingPhone}
          setIsSavingPhone={setIsSavingPhone}
          maskedEmail={maskedEmail}
          maskedPhone={maskedPhone}
        />
      </div>
    </div>
  );
}
