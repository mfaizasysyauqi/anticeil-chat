import { useTranslation } from '@/core/i18n/index';
import { AccountContactRows } from '@/features/user-settings/presentation/components/tabs/account/account-contact-rows';
import { AccountDisplayNameRow } from '@/features/user-settings/presentation/components/tabs/account/account-display-name-row';
import { AccountUsernameRow } from '@/features/user-settings/presentation/components/tabs/account/account-username-row';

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

  return (
    <div id="account-info" className="space-y-3 scroll-mt-4">
      <h3 className="text-sm font-bold text-foreground">
        {t('Account Info')}
      </h3>

      <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
        <AccountDisplayNameRow
          currentUserId={currentUser?.id}
          currentUserName={currentUserName}
          onSaveDisplayName={onSaveDisplayName}
          isSavingDisplayName={isSavingDisplayName}
          isDisplayNameCooldownActive={isDisplayNameCooldownActive}
          displayNameCooldownEndIso={displayNameCooldownEndIso}
          canRevertDisplayName={canRevertDisplayName}
          previousDisplayName={previousDisplayName}
          isEditingDisplayName={isEditingDisplayName}
          setIsEditingDisplayName={setIsEditingDisplayName}
          editDisplayNameInput={editDisplayNameInput}
          setEditDisplayNameInput={setEditDisplayNameInput}
        />

        <AccountUsernameRow
          onSaveUsername={onSaveUsername}
          isSavingUsername={isSavingUsername}
          effectiveIdentity={effectiveIdentity}
          suggestedUsername={suggestedUsername}
          usernameAvail={usernameAvail}
          isUsernameCooldownActive={isUsernameCooldownActive}
          usernameCooldownEndIso={usernameCooldownEndIso}
          canRevertUsername={canRevertUsername}
          previousUsername={previousUsername}
          heldUsernames={heldUsernames}
          isEditingUsername={isEditingUsername}
          setIsEditingUsername={setIsEditingUsername}
          editUsernameInput={editUsernameInput}
          setEditUsernameInput={setEditUsernameInput}
        />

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
