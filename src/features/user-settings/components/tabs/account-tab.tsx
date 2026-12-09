import React, { useState, useEffect, useMemo } from 'react';
import {
  User, Check, ChevronLeft, ShieldCheck, ShieldAlert,
  Smartphone, Key, Ban, ExternalLink, Pencil, Search,
  Lock, Trash2, Globe, Clock, Shield, ChevronRight, Laptop, Info, X, UserCheck, CheckCircle2, Users,
  Loader2, AlertTriangle, RotateCcw
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { cn, formatUsername } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { AccountStandingView } from './account/account-standing-view';
import { AccountSecuritySection } from './account/account-security-section';
import { AccountDevicesView } from './account/account-devices-view';
import { AccountTwoFactorModal } from './account/account-two-factor-modal';
import { securityApi, type AccountStandingResponse, type FamilyConnection } from '../../api/security-api';
import { userSettingsApi } from '../../api/user-settings-api';
import { profileApi } from '@/features/profile/api/profile-api';

function formatCooldownLabel(endIso?: string | null): string {
  if (!endIso) return '';
  const endMs = new Date(endIso).getTime();
  const diff = endMs - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return '';
  const totalHours = Math.ceil(diff / (60 * 60 * 1000));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  const dateStr = new Date(endMs).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const remStr = days > 0 ? (hours > 0 ? `${days} hari ${hours} jam` : `${days} hari`) : `${hours} jam`;
  return `${remStr} (hingga ${dateStr})`;
}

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
  onOpenEditProfile,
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

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editEmailInput.trim();
    if (!clean || clean === currentUser?.email) {
      setIsEditingEmail(false);
      return;
    }
    setIsSavingEmail(true);
    try {
      const res = await securityApi.updateEmail({
        email: clean,
        password: emailPasswordInput || undefined,
      });
      if (currentUser) {
        currentUser.email = res.email || clean;
      }
      toast.success(t('Email akun berhasil diperbarui!'));
      setIsEditingEmail(false);
      setEmailPasswordInput('');
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memperbarui email'));
    } finally {
      setIsSavingEmail(false);
    }
  };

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

  const handleSavePhone = async () => {
    setIsSavingPhone(true);
    try {
      const clean = editPhoneInput.trim();
      await profileApi.updateProfile({ phoneNumber: clean });
      toast.success(
        clean ? t('Nomor telepon berhasil diperbarui!') : t('Nomor telepon berhasil dihapus!'),
      );
      setIsEditingPhone(false);
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memperbarui nomor telepon'));
    } finally {
      setIsSavingPhone(false);
    }
  };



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
                <div id="account-info" className="space-y-3 scroll-mt-4">
                  <h3 className="text-sm font-bold text-foreground">
                    {t('Account Info')}
                  </h3>

                  <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                    {/* Display Name row */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 flex-wrap">
                          <span>{t('Display Name')}</span>
                          {isDisplayNameCooldownActive && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-warning/15 text-warning-text text-[10px] font-semibold normal-case">
                              <Clock className="w-2.5 h-2.5" />
                              {t('Masa tunggu 14 hari')}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-foreground">
                          {currentUserName}
                        </div>
                        {isDisplayNameCooldownActive && (
                          <div className="text-[11px] text-muted-foreground flex items-center gap-2 flex-wrap">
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
                          <div className="p-2.5 rounded-lg bg-warning/10 border border-warning/25 text-[11px] text-warning-text leading-relaxed">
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
                          <span className="text-[10px] text-muted-foreground">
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
                        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2 flex-wrap">
                          <span>{t('Username')}</span>
                          {isUsernameCooldownActive && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-warning/15 text-warning-text text-[10px] font-semibold normal-case">
                              <Clock className="w-2.5 h-2.5" />
                              {t('Masa tunggu 14 hari')}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-mono font-semibold text-foreground">
                          {formatUsername(effectiveIdentity?.username || suggestedUsername)}
                        </div>
                        {(isUsernameCooldownActive || heldUsernames.length > 0) && (
                          <div className="text-[11px] text-muted-foreground space-y-1 pt-0.5">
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
                              'text-[11px] font-medium flex items-center gap-1.5',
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
                          <div className="p-2.5 rounded-lg bg-warning/10 border border-warning/25 text-[11px] text-warning-text leading-relaxed">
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
                          <span className="text-[10px] text-muted-foreground">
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

                    {/* Email row */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          {t('Email')}
                        </div>
                        <div className="text-xs font-mono text-foreground mt-0.5 flex items-center gap-2">
                          <span>{isEmailRevealed ? currentUser?.email || t('Belum ditambahkan') : maskedEmail}</span>
                          {currentUser?.email && (
                            <button
                              type="button"
                              onClick={() => setIsEmailRevealed(!isEmailRevealed)}
                              className="text-primary hover:underline text-[11px] font-semibold cursor-pointer"
                            >
                              {isEmailRevealed ? t('Hide') : t('Reveal')}
                            </button>
                          )}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setIsEditingEmail(!isEditingEmail);
                          setEditEmailInput(currentUser?.email || '');
                          setEmailPasswordInput('');
                        }}
                        className="h-8 text-xs font-semibold px-3.5 cursor-pointer"
                      >
                        {isEditingEmail ? t('Batal') : t('Edit')}
                      </Button>
                    </div>

                    {isEditingEmail && (
                      <form onSubmit={handleEmailSubmit} className="p-4 bg-muted/20 space-y-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                            {t('Email Baru')}
                          </label>
                          <Input
                            type="email"
                            value={editEmailInput}
                            onChange={(e) => setEditEmailInput(e.target.value)}
                            placeholder={t('nama@email.com')}
                            className="text-xs h-9 bg-input border-border text-foreground"
                            required
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                            {t('Password Akun (Konfirmasi)')}
                          </label>
                          <Input
                            type="password"
                            value={emailPasswordInput}
                            onChange={(e) => setEmailPasswordInput(e.target.value)}
                            placeholder={t('Masukkan password akun Anda')}
                            className="text-xs h-9 bg-input border-border text-foreground"
                          />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={isSavingEmail}
                            onClick={() => setIsEditingEmail(false)}
                            className="h-8 text-xs font-semibold"
                          >
                            {t('Batal')}
                          </Button>
                          <Button
                            type="submit"
                            size="sm"
                            disabled={
                              isSavingEmail ||
                              !editEmailInput.trim() ||
                              editEmailInput.trim() === currentUser?.email
                            }
                            className="h-8 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
                          >
                            {isSavingEmail ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                                {t('Menyimpan...')}
                              </>
                            ) : (
                              t('Simpan Email')
                            )}
                          </Button>
                        </div>
                      </form>
                    )}

                    {/* Phone Number row */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          {t('Phone Number')}
                        </div>
                        <div className="text-xs font-mono text-foreground mt-0.5 flex items-center gap-2">
                          <span>
                            {editPhoneInput
                              ? isPhoneRevealed
                                ? editPhoneInput
                                : maskedPhone
                              : t('Belum ditambahkan')}
                          </span>
                          {editPhoneInput && (
                            <button
                              type="button"
                              onClick={() => setIsPhoneRevealed(!isPhoneRevealed)}
                              className="text-primary hover:underline text-[11px] font-semibold cursor-pointer"
                            >
                              {isPhoneRevealed ? t('Hide') : t('Reveal')}
                            </button>
                          )}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setIsEditingPhone(!isEditingPhone)}
                        className="h-8 text-xs font-semibold px-3.5 cursor-pointer"
                      >
                        {isEditingPhone ? t('Batal') : editPhoneInput ? t('Edit') : t('Tambah')}
                      </Button>
                    </div>

                    {isEditingPhone && (
                      <div className="p-4 bg-muted/20 space-y-2">
                        <Input
                          value={editPhoneInput}
                          onChange={(e) => setEditPhoneInput(e.target.value)}
                          placeholder="+62 812-xxxx-xxxx"
                          className="text-xs h-9 bg-input border-border text-foreground font-mono"
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            disabled={isSavingPhone}
                            onClick={handleSavePhone}
                            className="h-8 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
                          >
                            {isSavingPhone ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                                {t('Menyimpan...')}
                              </>
                            ) : (
                              t('Simpan Nomor')
                            )}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. Password & Security Section */}
                <AccountSecuritySection
                  onOpenDevices={() => setAccountSubView('devices')}
                  onOpen2FA={() => setIs2FAModalOpen(true)}
                  twoFactorEnabled={twoFactorEnabled}
                  sessionCount={sessionCount}
                />

                {/* 3. Account Status Section (Screenshot 2) */}
                <div id="account-status" className="space-y-3 scroll-mt-4">
                  <h3 className="text-sm font-bold text-foreground">
                    {t('Account Status')}
                  </h3>

                  {/* Age Group Alert Banner */}
                  {!isAgeNoticeDismissed && (
                    <div className="p-3.5 rounded-xl bg-info/10 border border-info/20 text-info-text flex items-start gap-3 relative shadow-xs">
                      <Info className="w-4 h-4 mt-0.5 shrink-0 text-info-text" />
                      <div className="text-xs leading-relaxed flex-1">
                        <span>
                          {t(
                            "Age groups determine if you can access content and settings meant for adults. You're in the adult age group (18+), so nothing changes for you.",
                          )}
                        </span>
                        <a
                          href="https://anticeil.com"
                          target="_blank"
                          rel="noreferrer"
                          className="underline ml-1 font-semibold hover:text-info-text"
                        >
                          {t('Learn more on our blog')}
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAgeNoticeDismissed(true);
                          userSettingsApi.updateSettings({ isAgeNoticeDismissed: true }).catch(() => {});
                        }}
                        className="text-info-text/70 hover:text-info-text p-0.5 cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                    {/* Age Group */}
                    <div className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <UserCheck className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <div className="text-xs font-semibold text-foreground">
                            {t('Age Group')}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {effectiveIdentity?.ageGroup === 'teen'
                              ? t('Akun Anda berada di kategori remaja (<18) dengan perlindungan keamanan Family Center.')
                              : t(
                                  "You're in the adult age group (18+) and have access to age-restricted content, spaces, and settings.",
                                )}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-foreground px-2.5 py-1 bg-muted rounded-md shrink-0">
                        {effectiveIdentity?.ageGroup === 'teen' ? t('Teen (<18)') : t('Adult')}
                      </span>
                    </div>

                    {/* Account Standing link -> opens Standing View */}
                    <div
                      onClick={() => setAccountSubView('standing')}
                      className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <CheckCircle2
                          className={cn(
                            'w-4 h-4',
                            !standing || standing.level === 'all_good'
                              ? 'text-success-text'
                              : standing.level === 'limited'
                              ? 'text-warning-text'
                              : 'text-destructive-text',
                          )}
                        />
                        <div>
                          <div className="text-xs font-semibold text-foreground">
                            {t('Account Standing')}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {t(
                              "Thank you for upholding Anticeil's Terms of Service and Community Guidelines. If you have a violation, it will appear here.",
                            )}
                          </div>
                        </div>
                      </div>
                      <div
                        className={cn(
                          'flex items-center gap-1 text-xs font-semibold shrink-0',
                          !standing || standing.level === 'all_good'
                            ? 'text-success-text group-hover:text-success-text'
                            : standing.level === 'limited'
                            ? 'text-warning-text group-hover:text-warning-text'
                            : 'text-destructive-text group-hover:text-destructive-text',
                        )}
                      >
                        <span>
                          {standing?.level === 'suspended'
                            ? t('Suspended')
                            : standing?.level === 'at_risk'
                            ? t('At Risk')
                            : standing?.level === 'very_limited'
                            ? t('Very Limited')
                            : standing?.level === 'limited'
                            ? t('Limited')
                            : t('All good')}
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Family Center Section (Screenshot 2) */}
                <div id="account-family" className="space-y-3 scroll-mt-4">
                  <h3 className="text-sm font-bold text-foreground">
                    {t('Family Center')}
                  </h3>

                  <div
                    onClick={() => onNavigateSection?.('account-family')}
                    className="rounded-xl border border-border bg-card p-4 flex items-center justify-between hover:bg-muted/30 transition-colors cursor-pointer group shadow-xs"
                  >
                    <div className="flex items-center gap-3">
                      <Users className="w-4 h-4 text-primary" />
                      <div>
                        <div className="text-xs font-semibold text-foreground flex items-center gap-2">
                          <span>{t('Set up Family Center')}</span>
                          {familyConnections.length > 0 && (
                            <span className="px-1.5 py-0.5 text-[10px] bg-success/20 text-success-text font-semibold rounded-full">
                              {familyConnections.length} {t('Terhubung')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground leading-relaxed max-w-lg">
                          {t(
                            "Stay informed about your teen's experience on Anticeil. See their activity, manage key safety settings, and start better conversations together.",
                          )}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                  </div>
                </div>

                {/* 5. Account Removal / Danger Zone (Screenshot 2) */}
                <div className="space-y-3 pt-2">
                  <div className="rounded-xl border border-destructive/20 bg-destructive/5 divide-y divide-destructive/10 overflow-hidden shadow-xs">
                    {/* Disable account */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-foreground">
                          {t('Disable your account')}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {t('Temporarily disable your account.')}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setShowDisableDialog(true)}
                        className="h-8 text-xs font-semibold border border-border/80 cursor-pointer"
                      >
                        {t('Disable Account')}
                      </Button>
                    </div>

                    {/* Delete account */}
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-destructive">
                          {t('Close your account')}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {t('Permanently close your account.')}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          setDeletePasswordInput('');
                          setShowDeleteDialog(true);
                        }}
                        className="h-8 text-xs font-semibold bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground shadow-xs cursor-pointer"
                      >
                        {t('Delete Account')}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Disable Account Confirmation Dialog */}
            <Dialog open={showDisableDialog} onOpenChange={setShowDisableDialog}>
              <DialogContent size="sm">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold text-foreground">
                    {t('Nonaktifkan Akun Anda?')}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground mt-2 leading-relaxed">
                    {t(
                      'Akun Anda akan dinonaktifkan sementara. Teman tidak dapat menghubungi Anda dan Anda akan dikeluarkan dari sesi saat ini. Anda dapat mengaktifkannya kembali sewaktu-waktu dengan login ulang.',
                    )}
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter className="mt-4 flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isDisablingAccount}
                    onClick={() => setShowDisableDialog(false)}
                    className="h-9 text-xs font-semibold"
                  >
                    {t('Batal')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isDisablingAccount}
                    onClick={handleDisableAccount}
                    className="h-9 text-xs font-bold bg-warning-solid hover:bg-warning-solid/90 text-warning-foreground cursor-pointer"
                  >
                    {isDisablingAccount ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                        {t('Menonaktifkan...')}
                      </>
                    ) : (
                      t('Nonaktifkan Akun')
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Permanent Delete Account Dialog */}
            <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
              <DialogContent size="sm" className="bg-card border-destructive/30 text-foreground">
                <DialogHeader>
                  <div className="flex items-center gap-2 text-destructive mb-1">
                    <AlertTriangle className="w-5 h-5 text-destructive" />
                    <DialogTitle className="text-base font-bold text-destructive">
                      {t('Hapus Akun Secara Permanen?')}
                    </DialogTitle>
                  </div>
                  <DialogDescription className="text-xs text-muted-foreground leading-relaxed space-y-2">
                    <p>
                      {t(
                        'Tindakan ini bersifat PERMANEN dan tidak dapat dibatalkan. Seluruh riwayat pesan, colonies/colony, profil, dan data terkait akan dihapus secara menyeluruh dari sistem.',
                      )}
                    </p>
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-2 my-2">
                  <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                    {t('Konfirmasi Password Akun')}
                  </label>
                  <Input
                    type="password"
                    value={deletePasswordInput}
                    onChange={(e) => setDeletePasswordInput(e.target.value)}
                    placeholder={t('Ketik password Anda untuk konfirmasi')}
                    className="text-xs h-9 bg-input border-border text-foreground"
                    autoComplete="current-password"
                  />
                </div>

                <DialogFooter className="mt-4 flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={isDeletingAccount}
                    onClick={() => setShowDeleteDialog(false)}
                    className="h-9 text-xs font-semibold"
                  >
                    {t('Batal')}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={isDeletingAccount}
                    onClick={handleDeleteAccount}
                    className="h-9 text-xs font-bold bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground cursor-pointer shadow-xs"
                  >
                    {isDeletingAccount ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                        {t('Menghapus...')}
                      </>
                    ) : (
                      t('Hapus Akun Permanen')
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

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
