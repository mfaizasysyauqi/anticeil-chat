import { useState, useEffect, useMemo } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { useUserBadges } from '@/shared/hooks/use-user-badges';
import { badgesApi } from '@/shared/api/badges/badges-api';
import { mergeBadgeOrder } from '@/shared/contracts/badges/usecases/merge-badge-order';
import type { BadgeId, UserBadgeItem } from '@/shared/contracts/badges/index';

export interface UseUserBadgesModalParams {
  onClose: () => void;
  userId?: string | null;
  currentUser?: any;
  initialBadgeId?: BadgeId;
  initialMode?: 'browse' | 'customize';
}

export function useUserBadgesModal({
  onClose,
  userId,
  currentUser,
  initialBadgeId,
  initialMode = 'browse',
}: UseUserBadgesModalParams) {
  const { t } = useTranslation();
  const isSelf = !userId || userId === currentUser?.id;
  const { summary, isLoading } = useUserBadges(isSelf ? currentUser?.id : userId, isSelf);

  const [selectedId, setSelectedId] = useState<BadgeId | null>(initialBadgeId || null);
  const [mode, setMode] = useState<'browse' | 'customize'>(initialMode);
  const [draftHiddenState, setDraftHiddenState] = useState<string[] | null>(null);
  const [draftOrderState, setDraftOrderState] = useState<string[] | null>(null);
  const savePreferencesMutation = useMutation({
    mutationFn: (payload: Parameters<typeof badgesApi.updatePreferences>[0]) =>
      badgesApi.updatePreferences(payload),
  });

  const badges = useMemo(() => summary?.badges || [], [summary?.badges]);
  const unlockedBadges = useMemo(() => badges.filter((b) => b.unlocked), [badges]);
  const lockedBadges = useMemo(() => badges.filter((b) => !b.unlocked), [badges]);

  const draftHidden = useMemo(
    () => draftHiddenState ?? summary?.stats.hiddenBadges ?? [],
    [draftHiddenState, summary?.stats.hiddenBadges],
  );

  const draftOrder = useMemo(() => {
    const unlockedIds = unlockedBadges.map((b) => b.id as string);
    return mergeBadgeOrder({
      unlockedIds,
      savedOrder: summary?.stats.badgeOrder || [],
      draftOrder: draftOrderState,
    });
  }, [draftOrderState, unlockedBadges, summary?.stats.badgeOrder]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeBadge: UserBadgeItem | null = useMemo(() => {
    if (selectedId) {
      const found = badges.find((b) => b.id === selectedId);
      if (found) return found;
    }
    return unlockedBadges[0] || badges[0] || null;
  }, [badges, unlockedBadges, selectedId]);

  const handleSelectBadge = (badge: UserBadgeItem) => {
    setSelectedId(badge.id);
    setMode('browse');
    if (isSelf && badge.isUnseen) {
      const key =
        badge.unlocked && badge.currentTierId
          ? `${badge.id}:${badge.currentTierId}`
          : badge.id;
      void badgesApi.markSeen([key]);
    }
  };

  const orderedCustomizeBadges = useMemo(() => {
    const byId = new Map(unlockedBadges.map((b) => [b.id as string, b]));
    const list: UserBadgeItem[] = [];
    for (const id of draftOrder) {
      const item = byId.get(id);
      if (item) list.push(item);
    }
    for (const b of unlockedBadges) {
      if (!list.some((x) => x.id === b.id)) list.push(b);
    }
    return list;
  }, [unlockedBadges, draftOrder]);

  const previewCustomizedBadges = useMemo(() => {
    const hiddenSet = new Set(draftHidden);
    return orderedCustomizeBadges.map((b) => ({
      ...b,
      visibleOnProfile: !hiddenSet.has(b.id),
    }));
  }, [orderedCustomizeBadges, draftHidden]);

  const handleToggleVisible = (id: string) => {
    setDraftHiddenState((prev) => {
      const base = prev ?? summary?.stats.hiddenBadges ?? [];
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    });
  };

  const handleMoveOrder = (id: string, dir: -1 | 1) => {
    const ids = orderedCustomizeBadges.map((b) => b.id as string);
    const idx = ids.indexOf(id);
    const targetIdx = idx + dir;
    if (idx === -1 || targetIdx < 0 || targetIdx >= ids.length) return;
    const next = [...ids];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    setDraftOrderState(next);
  };

  const handleSaveCustomization = async () => {
    try {
      await savePreferencesMutation.mutateAsync({
        hiddenBadges: draftHidden,
        badgeOrder: draftOrder,
      });
      setDraftHiddenState(null);
      setDraftOrderState(null);
      toast.success(t('Preferensi lencana profil berhasil disimpan'));
      setMode('browse');
    } catch {
      toast.error(t('Gagal menyimpan preferensi lencana'));
    }
  };

  const handleResetDefaults = () => {
    setDraftHiddenState([]);
    setDraftOrderState(unlockedBadges.map((b) => b.id));
  };

  return {
    isSelf,
    isLoading,
    badges,
    unlockedBadges,
    lockedBadges,
    activeBadge,
    mode,
    setMode,
    draftHidden,
    orderedCustomizeBadges,
    previewCustomizedBadges,
    isSavingPrefs: savePreferencesMutation.isPending,
    handleSelectBadge,
    handleToggleVisible,
    handleMoveOrder,
    handleSaveCustomization,
    handleResetDefaults,
  };
}
