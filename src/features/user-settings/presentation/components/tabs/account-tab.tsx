import { AccountStandingView } from '@/features/user-settings/presentation/components/tabs/account/account-standing-view';
import { AccountSecuritySection } from '@/features/user-settings/presentation/components/tabs/account/account-security-section';
import { AccountDevicesView } from '@/features/user-settings/presentation/components/tabs/account/account-devices-view';
import { AccountTwoFactorModal } from '@/features/user-settings/presentation/components/tabs/account/account-two-factor-modal';
import { AccountInfoSection } from '@/features/user-settings/presentation/components/tabs/account/account-info-section';
import { AccountStatusSection } from '@/features/user-settings/presentation/components/tabs/account/account-status-section';
import { AccountFamilySection } from '@/features/user-settings/presentation/components/tabs/account/account-family-section';
import { AccountDangerZone } from '@/features/user-settings/presentation/components/tabs/account/account-danger-zone';
import { AccountDisableDialog, AccountDeleteDialog } from '@/features/user-settings/presentation/components/tabs/account/account-danger-dialogs';
import { useAccountTabState } from '@/features/user-settings/presentation/components/tabs/account/use-account-tab-state';
import { useAccountTabIdentity } from '@/features/user-settings/presentation/components/tabs/account/use-account-tab-identity';
import { userSettingsApi } from '@/features/user-settings/data/datasources/user-settings-api';

export interface AccountTabProps {
  currentUser: any;
  currentUserName: string;
  onSaveDisplayName: (name: string) => Promise<void> | void;
  isSavingDisplayName?: boolean;
  onSaveUsername: (username: string) => Promise<void> | void;
  isSavingUsername?: boolean;
  onNavigateSection?: (section: string) => void;
  onOpenEditProfile?: () => void;
  open?: boolean;
  onLogout?: () => void;
}

export function AccountTab({
  currentUser,
  currentUserName,
  onSaveDisplayName,
  isSavingDisplayName = false,
  onSaveUsername,
  isSavingUsername = false,
  onNavigateSection,
  onOpenEditProfile: _onOpenEditProfile,
  open = true,
  onLogout,
}: AccountTabProps) {
  const account = useAccountTabState({ open, currentUser, currentUserName, onLogout });
  const {
    accountSubView,
    setAccountSubView,
    isEmailRevealed,
    setIsEmailRevealed,
    isPhoneRevealed,
    setIsPhoneRevealed,
    isAgeNoticeDismissed,
    setIsAgeNoticeDismissed,
    isEditingUsername,
    setIsEditingUsername,
    isEditingDisplayName,
    setIsEditingDisplayName,
    isEditingEmail,
    setIsEditingEmail,
    isEditingPhone,
    setIsEditingPhone,
    is2FAModalOpen,
    setIs2FAModalOpen,
    twoFactorEnabled,
    sessionCount,
    isSavingEmail,
    setIsSavingEmail,
    emailPasswordInput,
    setEmailPasswordInput,
    showDisableDialog,
    setShowDisableDialog,
    isDisablingAccount,
    showDeleteDialog,
    setShowDeleteDialog,
    isDeletingAccount,
    deletePasswordInput,
    setDeletePasswordInput,
    suggestedUsername,
    editDisplayNameInput,
    setEditDisplayNameInput,
    editUsernameInput,
    setEditUsernameInput,
    editEmailInput,
    setEditEmailInput,
    editPhoneInput,
    setEditPhoneInput,
    isSavingPhone,
    setIsSavingPhone,
    effectiveIdentity,
    standing,
    familyConnections,
    loadSecurityData,
    handleDisableAccount,
    handleDeleteAccount,
    maskedEmail,
    maskedPhone,
  } = account;
  const {
    usernameAvail,
    usernameCooldownEndIso,
    isUsernameCooldownActive,
    previousUsername,
    canRevertUsername,
    heldUsernames,
    displayNameCooldownEndIso,
    isDisplayNameCooldownActive,
    previousDisplayName,
    canRevertDisplayName,
  } = useAccountTabIdentity({
    effectiveIdentity,
    isEditingUsername,
    editUsernameInput,
    suggestedUsername,
  });

  return (
    <>
      {/* SUBVIEW: ACCOUNT STANDING */}
      {accountSubView === 'standing' ? (
        <AccountStandingView
          currentUserName={currentUserName}
          currentUser={currentUser}
          onBack={() => setAccountSubView('main')}
        />
      ) : accountSubView === 'devices' ? (
        <AccountDevicesView
          onBack={() => {
            setAccountSubView('main');
            loadSecurityData();
          }}
        />
      ) : (
        /* MAIN ACCOUNT VIEW */
        <div className="space-y-6">
          {/* 1. Account Info Section */}
          <AccountInfoSection
            currentUser={currentUser}
            currentUserName={currentUserName}
            onSaveDisplayName={onSaveDisplayName}
            isSavingDisplayName={isSavingDisplayName}
            onSaveUsername={onSaveUsername}
            isSavingUsername={isSavingUsername}
            effectiveIdentity={effectiveIdentity}
            suggestedUsername={suggestedUsername}
            usernameAvail={usernameAvail}
            isDisplayNameCooldownActive={isDisplayNameCooldownActive}
            displayNameCooldownEndIso={displayNameCooldownEndIso}
            canRevertDisplayName={canRevertDisplayName}
            previousDisplayName={previousDisplayName}
            isUsernameCooldownActive={isUsernameCooldownActive}
            usernameCooldownEndIso={usernameCooldownEndIso}
            canRevertUsername={canRevertUsername}
            previousUsername={previousUsername}
            heldUsernames={heldUsernames}
            isEditingDisplayName={isEditingDisplayName}
            setIsEditingDisplayName={setIsEditingDisplayName}
            editDisplayNameInput={editDisplayNameInput}
            setEditDisplayNameInput={setEditDisplayNameInput}
            isEditingUsername={isEditingUsername}
            setIsEditingUsername={setIsEditingUsername}
            editUsernameInput={editUsernameInput}
            setEditUsernameInput={setEditUsernameInput}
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

          {/* 2. Password & Security Section */}
          <AccountSecuritySection
            onOpenDevices={() => setAccountSubView('devices')}
            onOpen2FA={() => setIs2FAModalOpen(true)}
            twoFactorEnabled={twoFactorEnabled}
            sessionCount={sessionCount}
          />

          {/* 3. Account Status Section (Screenshot 2) */}
          <AccountStatusSection
            isAgeNoticeDismissed={isAgeNoticeDismissed}
            onDismissAgeNotice={() => {
              setIsAgeNoticeDismissed(true);
              userSettingsApi.updateSettings({ isAgeNoticeDismissed: true }).catch(() => {});
            }}
            effectiveIdentity={effectiveIdentity}
            standing={standing}
            onOpenStanding={() => setAccountSubView('standing')}
          />

          {/* 4. Family Center Section (Screenshot 2) */}
          <AccountFamilySection
            familyConnections={familyConnections}
            onNavigateSection={onNavigateSection}
          />

          {/* 5. Account Removal / Danger Zone (Screenshot 2) */}
          <AccountDangerZone
            onDisableAccount={() => setShowDisableDialog(true)}
            onDeleteAccount={() => {
              setDeletePasswordInput('');
              setShowDeleteDialog(true);
            }}
          />
        </div>
      )}

      {/* Disable Account Confirmation Dialog */}
      <AccountDisableDialog
        open={showDisableDialog}
        onOpenChange={setShowDisableDialog}
        isDisabling={isDisablingAccount}
        onConfirm={handleDisableAccount}
      />

      {/* Permanent Delete Account Dialog */}
      <AccountDeleteDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        isDeleting={isDeletingAccount}
        password={deletePasswordInput}
        setPassword={setDeletePasswordInput}
        onConfirm={handleDeleteAccount}
      />

      {/* 2FA Authenticator Modal */}
      <AccountTwoFactorModal
        open={is2FAModalOpen}
        onOpenChange={(val) => {
          setIs2FAModalOpen(val);
          if (!val) loadSecurityData();
        }}
        userEmail={currentUser?.email}
      />
    </>
  );
}
