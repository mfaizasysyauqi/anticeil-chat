import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { AccountStandingView } from './account/account-standing-view';
import { AccountSecuritySection } from './account/account-security-section';
import { AccountDevicesView } from './account/account-devices-view';
import { AccountTwoFactorModal } from './account/account-two-factor-modal';
import { AccountInfoSection } from './account/account-info-section';
import { AccountStatusSection } from './account/account-status-section';
import { AccountFamilySection } from './account/account-family-section';
import { AccountDangerZone } from './account/account-danger-zone';
import { AccountDisableDialog, AccountDeleteDialog } from './account/account-danger-dialogs';
import { securityApi, type AccountStandingResponse, type FamilyConnection } from '../../api/security-api';
import { userSettingsApi } from '../../api/user-settings-api';
import { profileApi } from '@/features/profile/api/profile-api';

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
  const { t } = useTranslation();
  const [accountSubView, setAccountSubView] = useState<'main' | 'standing' | 'devices'>('main');

  // Reveal toggles for sensitive account info
  const [isEmailRevealed, setIsEmailRevealed] = useState(false);
  const [isPhoneRevealed, setIsPhoneRevealed] = useState(false);
  const [isAgeNoticeDismissed, setIsAgeNoticeDismissed] = useState(false);

  // Edit modals/dialogs state
  const [isEditingUsername, setIsEditingUsername] = useState(false);
  const [isEditingDisplayName, setIsEditingDisplayName] = useState(false);
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [isEditingPhone, setIsEditingPhone] = useState(false);

  // Security & 2FA state
  const [is2FAModalOpen, setIs2FAModalOpen] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [sessionCount, setSessionCount] = useState(1);

  // Email update state
  const [isSavingEmail, setIsSavingEmail] = useState(false);
  const [emailPasswordInput, setEmailPasswordInput] = useState('');

  // Account removal & disable state
  const [showDisableDialog, setShowDisableDialog] = useState(false);
  const [isDisablingAccount, setIsDisablingAccount] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deletePasswordInput, setDeletePasswordInput] = useState('');

  const loadSecurityData = React.useCallback(async () => {
    try {
      const [sessions, tfa] = await Promise.all([
        securityApi.getSessions(),
        securityApi.getTwoFactorStatus(),
      ]);
      if (Array.isArray(sessions)) {
        setSessionCount(sessions.length);
      }
      if (tfa) {
        setTwoFactorEnabled(Boolean(tfa.isEnabled));
      }
    } catch (err) {
      console.error('Failed to load security status:', err);
    }
  }, []);


  // Account name & username state
  const suggestedUsername = useMemo(() => {
    if (currentUser?.username) return currentUser.username;
    if (currentUser?.email) {
      return (
        currentUser.email
          .split('@')[0]
          .toLowerCase()
          .replace(/[^a-z0-9_]/g, '_')
          .replace(/_+/g, '_')
          .replace(/^_|_$/g, '')
          .slice(0, 32) || ''
      );
    }
    return '';
  }, [currentUser?.username, currentUser?.email]);

  const [editDisplayNameInput, setEditDisplayNameInput] = useState(currentUserName);
  const [editUsernameInput, setEditUsernameInput] = useState(suggestedUsername);
  const [editEmailInput, setEditEmailInput] = useState(currentUser?.email || '');
  const [editPhoneInput, setEditPhoneInput] = useState('');
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [identityStatus, setIdentityStatus] = useState<Record<string, any> | null>(null);
  const [standing, setStanding] = useState<AccountStandingResponse | null>(null);
  const [usernameAvail, setUsernameAvail] = useState<{
    status: string;
    message: string;
    checking?: boolean;
  } | null>(null);

  // Family Center summary count (full UI & controls live in FamilyCenterTab)
  const [familyConnections, setFamilyConnections] = useState<FamilyConnection[]>(() => {
    try {
      const stored = localStorage.getItem('anticeil_family_connections');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const syncFamily = () => {
      securityApi.getFamilyState().then((res) => {
        if (Array.isArray(res.connections)) setFamilyConnections(res.connections);
      }).catch(() => {});
    };
    const syncIdentity = () => {
      securityApi.getIdentityStatus().then((res) => {
        if (res) setIdentityStatus(res);
      }).catch(() => {});
    };
    const onIdentityEvent = (e: any) => {
      if (e?.detail) setIdentityStatus(e.detail);
      else syncIdentity();
    };
    window.addEventListener('anticeil_family_updated', syncFamily);
    window.addEventListener('anticeil_user_identity_updated', onIdentityEvent);
    if (open) {
      setEditDisplayNameInput(currentUserName);
      setEditUsernameInput(suggestedUsername);
      setEditEmailInput(currentUser?.email || '');
      loadSecurityData();
      syncFamily();
      syncIdentity();
      securityApi.getStanding().then(setStanding).catch(() => {});
      userSettingsApi.getSettings().then((s) => {
        if (s?.isAgeNoticeDismissed !== undefined) {
          setIsAgeNoticeDismissed(Boolean(s.isAgeNoticeDismissed));
        }
      }).catch(() => {});

      // Load phone from user profile
      profileApi.getProfile().then((prof) => {
        if (prof?.phoneNumber) {
          setEditPhoneInput(prof.phoneNumber);
        } else if (currentUser?.phoneNumber) {
          setEditPhoneInput(currentUser.phoneNumber);
        } else {
          setEditPhoneInput('');
        }
      }).catch(() => {});
    }
    return () => {
      window.removeEventListener('anticeil_family_updated', syncFamily);
      window.removeEventListener('anticeil_user_identity_updated', onIdentityEvent);
    };
  }, [open, currentUserName, suggestedUsername, currentUser?.email, currentUser?.phoneNumber, loadSecurityData]);

  const effectiveIdentity = identityStatus || currentUser || {};

  const usernameLastChangedAt = effectiveIdentity?.usernameLastChangedAt;
  const usernameCooldownEndIso =
    effectiveIdentity?.usernameCooldownEndsAt ||
    (usernameLastChangedAt
      ? new Date(new Date(usernameLastChangedAt).getTime() + 14 * 24 * 60 * 60 * 1000).toISOString()
      : null);
  const isUsernameCooldownActive = Boolean(
    usernameCooldownEndIso && new Date(usernameCooldownEndIso).getTime() > Date.now(),
  );
  const previousUsername: string | null = effectiveIdentity?.previousUsername || null;
  const canRevertUsername = Boolean(effectiveIdentity?.canRevertUsername && previousUsername);
  const heldUsernames: Array<{ username: string; heldUntil: string; canRevert?: boolean }> = Array.isArray(
    effectiveIdentity?.heldUsernames,
  )
    ? effectiveIdentity.heldUsernames
    : [];

  const displayNameLastChangedAt = effectiveIdentity?.displayNameLastChangedAt;
  const displayNameCooldownEndIso =
    effectiveIdentity?.displayNameCooldownEndsAt ||
    (displayNameLastChangedAt
      ? new Date(new Date(displayNameLastChangedAt).getTime() + 14 * 24 * 60 * 60 * 1000).toISOString()
      : null);
  const isDisplayNameCooldownActive = Boolean(
    displayNameCooldownEndIso && new Date(displayNameCooldownEndIso).getTime() > Date.now(),
  );
  const previousDisplayName: string | null = effectiveIdentity?.previousDisplayName || null;
  const canRevertDisplayName = Boolean(effectiveIdentity?.canRevertDisplayName && previousDisplayName);

  useEffect(() => {
    if (!isEditingUsername) {
      setUsernameAvail(null);
      return;
    }
    const clean = editUsernameInput.trim().toLowerCase().replace(/^@+/, '');
    const currentClean = String(effectiveIdentity?.username || suggestedUsername || '').toLowerCase();
    if (!clean || clean === currentClean) {
      setUsernameAvail(null);
      return;
    }
    setUsernameAvail({ status: 'checking', message: t('Memeriksa ketersediaan...'), checking: true });
    const timer = window.setTimeout(() => {
      securityApi
        .checkUsernameAvailability(clean)
        .then((res) => setUsernameAvail(res))
        .catch(() => setUsernameAvail(null));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [isEditingUsername, editUsernameInput, effectiveIdentity?.username, suggestedUsername, t]);

  const handleDisableAccount = async () => {
    setIsDisablingAccount(true);
    try {
      await securityApi.disableAccount();
      toast.success(t('Akun Anda telah dinonaktifkan sementara.'));
      setShowDisableDialog(false);
      onLogout?.();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menonaktifkan akun'));
    } finally {
      setIsDisablingAccount(false);
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      await securityApi.deleteAccount(deletePasswordInput || undefined);
      toast.success(t('Akun Anticeil Anda berhasil dihapus secara permanen.'));
      setShowDeleteDialog(false);
      onLogout?.();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menghapus akun'));
    } finally {
      setIsDeletingAccount(false);
    }
  };

  // Masked helpers
  const maskedEmail = useMemo(() => {
    const email = currentUser?.email;
    if (!email) return 'Belum ditambahkan';
    const [name, domain] = email.split('@');
    if (!domain) return email;
    const visibleChars = Math.min(2, name.length);
    const maskedName = name.slice(0, visibleChars) + '••••••••••';
    return `${maskedName}@${domain}`;
  }, [currentUser?.email]);

  const maskedPhone = useMemo(() => {
    if (!editPhoneInput) return '';
    const clean = editPhoneInput.trim();
    if (clean.length <= 4) return clean;
    return `••••••••••••${clean.slice(-4)}`;
  }, [editPhoneInput]);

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
