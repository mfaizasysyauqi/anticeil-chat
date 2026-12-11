import { useEffect } from 'react';
import { extractInviteCode, getSafeStoredPendingInvite } from '@/features/colonies/api/colonies-api';
import { authenticationSession } from '@/features/chat/presentation/hooks/chat-init.shared';
import type { UseChatInitLoaderProps } from '@/features/chat/presentation/hooks/chat-init-loader-types';

export function useChatInitInvites({
  currentUser,
  setSelectedActivityAppId,
  setIsActivityOpen,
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
      setSelectedActivityAppId(activityParam);
      setIsActivityOpen(true);
    }
    if (inviteParam) {
      if (onOpenInvitePreview) {
        onOpenInvitePreview(inviteParam);
      } else if (authenticationSession.getToken()) {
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
      const urlFamilyCode =
        urlParams.get('family_code') ||
        (window.location.pathname.toLowerCase().startsWith('/family-pair') ? urlParams.get('code') : null);
      const pendingFamilyCode = (
        urlFamilyCode ||
        sessionStorage.getItem('anticeil_pending_family_code') ||
        ''
      )
        .trim()
        .toUpperCase();

      if (pendingFamilyCode) {
        sessionStorage.setItem('anticeil_pending_family_code', pendingFamilyCode);
        if (urlFamilyCode || window.location.pathname.toLowerCase().startsWith('/family-pair')) {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('family_code');
          if (window.location.pathname.toLowerCase().startsWith('/family-pair')) {
            cleanUrl.searchParams.delete('code');
            cleanUrl.pathname = '/applications';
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
