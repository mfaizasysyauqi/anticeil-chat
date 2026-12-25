import { useEffect } from 'react';
import { extractInviteCode, getSafeStoredPendingInvite } from '@/shared/api/colonies/colonies-api';
import { authenticationSession } from '@/shared/hooks/chat-init.shared';
import type { UseChatInitLoaderProps } from '@/features/chat/presentation/hooks/chat-init-loader-types';

export function useChatInitInvites({
  currentUser,
  setSelectedAntAppId,
  setIsAntAppOpen,
  handleJoinColony,
  onOpenInvitePreview,
}: UseChatInitLoaderProps) {
  // 1a. Initial URL Invite & Activity Params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteParam =
      params.get('invite') ||
      extractInviteCode(window.location.href) ||
      getSafeStoredPendingInvite();
    const activityParam = params.get('activity');
    if (activityParam) {
      setSelectedAntAppId(activityParam);
      setIsAntAppOpen(true);
    }
    if (inviteParam) {
      if (onOpenInvitePreview) {
        onOpenInvitePreview(inviteParam);
      } else if (authenticationSession.hasSession()) {
        handleJoinColony(inviteParam);
      }
    }
  }, []);

  // 1b. Post-login auto-join for pending invites & family links
  useEffect(() => {
    const uid = currentUser?.id || authenticationSession.getUser()?.id;
    if (!uid) return;
    try {
      const shouldAutoJoin = sessionStorage.getItem('anticeil_auto_join_invite') === '1';
      const pendingCode =
        getSafeStoredPendingInvite() ||
        extractInviteCode(window.location.href);
      if (shouldAutoJoin && pendingCode) {
        sessionStorage.removeItem('anticeil_auto_join_invite');
        sessionStorage.removeItem('anticeil_pending_invite');
        handleJoinColony(pendingCode);
      }

      const urlParams = new URLSearchParams(window.location.search);
      const basePath = import.meta.env.BASE_URL.replace(/\/+$/, '');
      const rawPath = window.location.pathname;
      const appPath = (
        basePath && (rawPath === basePath || rawPath.startsWith(`${basePath}/`))
          ? rawPath.slice(basePath.length) || '/'
          : rawPath
      ).toLowerCase();
      const urlFamilyCode =
        urlParams.get('family_code') ||
        (appPath.startsWith('/family-pair') ? urlParams.get('code') : null);
      const pendingFamilyCode = (
        urlFamilyCode ||
        sessionStorage.getItem('anticeil_pending_family_code') ||
        ''
      )
        .trim()
        .toUpperCase();

      if (pendingFamilyCode) {
        sessionStorage.setItem('anticeil_pending_family_code', pendingFamilyCode);
        if (urlFamilyCode || appPath.startsWith('/family-pair')) {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('family_code');
          if (appPath.startsWith('/family-pair')) {
            cleanUrl.searchParams.delete('code');
            cleanUrl.pathname = `${basePath}/antapps`;
          }
          window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search);
        }
        window.setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('anticeil_open_user_settings', { detail: { section: 'account-family' } }),
          );
        }, 120);
      }
    } catch {}
  }, [currentUser?.id]);
}
