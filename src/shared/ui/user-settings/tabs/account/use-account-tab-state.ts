import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { securityApi, type AccountStandingResponse, type FamilyConnection } from '@/shared/api/user-settings/security-api';
import { userSettingsApi } from '@/shared/api/user-settings/user-settings-api';
import { profileApi } from '@/shared/api/profile/profile-api';

interface UseAccountTabStateArgs {
  open: boolean;
  currentUser: any;
  currentUserName: string;
  onLogout?: () => void;
}

export function useAccountTabState({
  open,
  currentUser,
  currentUserName,
  onLogout,
}: UseAccountTabStateArgs) {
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

  const loadSecurityData = useCallback(async () => {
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

  const disableAccountMutation = useMutation({
    mutationFn: () => securityApi.disableAccount(),
  });

  const deleteAccountMutation = useMutation({
    mutationFn: (password?: string) => securityApi.deleteAccount(password),
  });

  const handleDisableAccount = async () => {
    setIsDisablingAccount(true);
    try {
      await disableAccountMutation.mutateAsync();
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
      await deleteAccountMutation.mutateAsync(deletePasswordInput || undefined);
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

  return {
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
  };
}
