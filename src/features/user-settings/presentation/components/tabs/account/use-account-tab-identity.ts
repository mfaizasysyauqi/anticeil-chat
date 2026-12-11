import { useEffect, useState } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { securityApi } from '@/features/user-settings/data/datasources/security-api';

interface UseAccountTabIdentityArgs {
  effectiveIdentity: Record<string, any>;
  isEditingUsername: boolean;
  editUsernameInput: string;
  suggestedUsername: string;
}

export function useAccountTabIdentity({
  effectiveIdentity,
  isEditingUsername,
  editUsernameInput,
  suggestedUsername,
}: UseAccountTabIdentityArgs) {
  const { t } = useTranslation();
  const [usernameAvail, setUsernameAvail] = useState<{
    status: string;
    message: string;
    checking?: boolean;
  } | null>(null);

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

  return {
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
  };
}
