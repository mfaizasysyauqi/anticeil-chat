import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Lock,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Check,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { BadgeArtwork } from './badge-artwork';
import { UserBadgeStrip } from './user-badge-strip';
import { useUserBadges } from '../hooks/use-user-badges';
import { badgesApi, OPEN_BADGES_MODAL_EVENT } from '../api/badges-api';
import type {
  BadgeActionType,
  BadgeId,
  BadgeRarity,
  OpenBadgesModalDetail,
  UserBadgeItem,
} from '../types';

export interface UserBadgesModalProps {
  open: boolean;
  onClose: () => void;
  userId?: string | null;
  currentUser?: any;
  initialBadgeId?: BadgeId;
  initialMode?: 'browse' | 'customize';
}

const RARITY_BADGE_MAP: Record<
  BadgeRarity,
  { label: string; className: string; symbol: string }
> = {
  common: {
    label: 'COMMON',
    symbol: '●',
    className: 'border-border bg-muted/60 text-muted-foreground',
  },
  uncommon: {
    label: 'UNCOMMON',
    symbol: '◆',
    className: 'border-success/40 bg-success/10 text-success-text',
  },
  rare: {
    label: 'RARE',
    symbol: '▲',
    className: 'border-accent-indigo/50 bg-accent-indigo/15 text-accent-indigo-text',
  },
  epic: {
    label: 'EPIC',
    symbol: '◆',
    className: 'border-accent-purple/50 bg-accent-purple/15 text-accent-purple-text',
  },
  legendary: {
    label: 'LEGENDARY',
    symbol: '★',
    className: 'border-warning/50 bg-warning/15 text-warning-text',
  },
  legacy: {
    label: 'LEGACY',
    symbol: '#',
    className: 'border-accent-teal/50 bg-accent-teal/15 text-accent-teal-text',
  },
  staff: {
    label: 'STAFF',
    symbol: '✦',
    className: 'border-info/50 bg-info/15 text-info-text',
  },
};

function navigateForBadgeAction(actionType: BadgeActionType | undefined, onClose: () => void) {
  if (!actionType) return;
  onClose();
  if (actionType === 'nectar') {
    window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'nitro' } }));
  } else if (actionType === 'boost') {
    window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'boost' } }));
  } else if (actionType === 'gifts') {
    window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'gifts' } }));
  } else if (actionType === 'games') {
    window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'registered_games' } }));
  } else if (actionType === 'shop') {
    window.dispatchEvent(new CustomEvent('anticeil_close_user_settings'));
    window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'shop' }));
  } else if (actionType === 'quests') {
    window.dispatchEvent(new CustomEvent('anticeil_close_user_settings'));
    window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'quests' }));
  }
}

function UserBadgesModalContent({
  onClose,
  userId,
  currentUser,
  initialBadgeId,
  initialMode = 'browse',
}: Omit<UserBadgesModalProps, 'open'>) {
  const { t } = useTranslation();
  const isSelf = !userId || userId === currentUser?.id;
  const { summary, isLoading } = useUserBadges(isSelf ? currentUser?.id : userId, isSelf);

  const [selectedId, setSelectedId] = useState<BadgeId | null>(initialBadgeId || null);
  const [mode, setMode] = useState<'browse' | 'customize'>(initialMode);
  const [draftHiddenState, setDraftHiddenState] = useState<string[] | null>(null);
  const [draftOrderState, setDraftOrderState] = useState<string[] | null>(null);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  const badges = useMemo(() => summary?.badges || [], [summary?.badges]);
  const unlockedBadges = useMemo(() => badges.filter((b) => b.unlocked), [badges]);
  const lockedBadges = useMemo(() => badges.filter((b) => !b.unlocked), [badges]);

  const draftHidden = useMemo(
    () => draftHiddenState ?? summary?.stats.hiddenBadges ?? [],
    [draftHiddenState, summary?.stats.hiddenBadges],
  );

  const draftOrder = useMemo(() => {
    if (draftOrderState) return draftOrderState;
    const unlockedIds = unlockedBadges.map((b) => b.id as string);
    const saved = (summary?.stats.badgeOrder || []).filter((id) => unlockedIds.includes(id));
    const rest = unlockedIds.filter((id) => !saved.includes(id));
    return [...saved, ...rest];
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
    setIsSavingPrefs(true);
    try {
      await badgesApi.updatePreferences({
        hiddenBadges: draftHidden,
        badgeOrder: draftOrder,
      });
      setDraftHiddenState(null);
      setDraftOrderState(null);
      toast.success(t('Preferensi lencana profil berhasil disimpan'));
      setMode('browse');
    } catch {
      toast.error(t('Gagal menyimpan preferensi lencana'));
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const renderTileGrid = (items: UserBadgeItem[]) => (
    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
      {items.map((badge) => {
        const isSelected = mode === 'browse' && activeBadge?.id === badge.id;
        return (
          <button
            key={badge.id}
            type="button"
            onClick={() => handleSelectBadge(badge)}
            title={badge.title}
            className={cn(
              'relative h-13 rounded-xl border flex items-center justify-center transition-all cursor-pointer',
              'bg-card/70 hover:bg-card border-border/60 hover:border-border',
              isSelected && 'ring-2 ring-primary border-primary bg-primary/10',
            )}
          >
            <BadgeArtwork
              badgeId={badge.id}
              tierIndex={Math.max(0, badge.currentTierIndex)}
              color={badge.currentTierColor}
              size="sm"
              locked={!badge.unlocked}
            />
            {isSelf && badge.isUnseen && (
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary ring-2 ring-background"
                aria-label={t('New badge')}
              />
            )}
          </button>
        );
      })}
    </div>
  );

  const rarityInfo = activeBadge?.rarity ? RARITY_BADGE_MAP[activeBadge.rarity] : null;
  const showProgressCard =
    activeBadge &&
    activeBadge.tiers.length > 0 &&
    activeBadge.progress.nextThreshold !== null &&
    (activeBadge.unlocked || activeBadge.id === 'account_age');

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-backdrop backdrop-blur-xs p-3 sm:p-5 animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('Your badges')}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] max-h-[92dvh] h-[min(630px,88dvh)] rounded-2xl border border-border bg-background text-foreground shadow-2xl overflow-hidden flex flex-col md:flex-row"
      >
        {/* LEFT PANE: Badge Directory */}
        <aside className="w-full md:w-[272px] shrink-0 border-b md:border-b-0 md:border-r border-border/70 bg-sidebar/60 flex flex-col min-h-0 max-h-[40vh] md:max-h-full">
          <div className="p-4 sm:p-5 flex-1 overflow-y-auto custom-scrollbar space-y-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold tracking-tight text-foreground">
                  {isSelf ? t('Your badges') : t('Badges')}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="md:hidden h-7 w-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                  aria-label={t('Tutup')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('Browse your badges and discover new ones you can unlock.')}
              </p>
            </div>

            {isLoading && badges.length === 0 ? (
              <div className="flex items-center justify-center py-8 text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin" />
              </div>
            ) : (
              <>
                {unlockedBadges.length > 0 ? (
                  renderTileGrid(unlockedBadges)
                ) : (
                  <div className="rounded-xl border border-dashed border-border/70 p-3 text-center text-[11px] text-muted-foreground">
                    {t('No badges unlocked yet. Complete milestones below to earn your first badge!')}
                  </div>
                )}

                {lockedBadges.length > 0 && (
                  <div className="space-y-2.5 pt-1">
                    <div className="text-xs font-bold text-foreground/90">
                      {t('Available to unlock')}
                    </div>
                    {renderTileGrid(lockedBadges)}
                  </div>
                )}
              </>
            )}
          </div>

          {isSelf && (
            <div className="p-3 border-t border-border/70 shrink-0 bg-sidebar/80">
              <Button
                type="button"
                variant={mode === 'customize' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setMode((m) => (m === 'customize' ? 'browse' : 'customize'))}
                className="w-full h-9 text-xs font-semibold gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t('Customize Your Badges')}</span>
              </Button>
            </div>
          )}
        </aside>

        {/* RIGHT PANE: Detail or Customize View */}
        <section className="flex-1 min-h-0 flex flex-col bg-background relative">
          <button
            type="button"
            onClick={onClose}
            className="hidden md:flex absolute top-3.5 right-3.5 z-20 h-8 w-8 rounded-full items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer"
            aria-label={t('Tutup')}
          >
            <X className="w-4 h-4" />
          </button>

          {mode === 'customize' && isSelf ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="p-5 sm:p-6 flex-1 overflow-y-auto custom-scrollbar space-y-5">
                <div className="space-y-1 pr-8">
                  <h3 className="text-lg font-extrabold tracking-tight text-foreground">
                    {t('Customize Your Badges')}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t('Choose which unlocked badges appear on your profile and reorder them.')}
                  </p>
                </div>

                {/* Live Profile Preview Pill */}
                <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('Profile Preview')}
                  </div>
                  {previewCustomizedBadges.some((b) => b.visibleOnProfile) ? (
                    <UserBadgeStrip badges={previewCustomizedBadges} maxVisible={12} size="sm" />
                  ) : (
                    <div className="text-xs text-muted-foreground italic">
                      {t('No visible badges selected.')}
                    </div>
                  )}
                </div>

                {/* Unlocked Badges Toggle & Order List */}
                <div className="space-y-2">
                  {orderedCustomizeBadges.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border/70 p-6 text-center text-xs text-muted-foreground">
                      {t('Unlock at least one badge first to customize your profile display.')}
                    </div>
                  ) : (
                    orderedCustomizeBadges.map((b, idx) => {
                      const isVisible = !draftHidden.includes(b.id);
                      return (
                        <div
                          key={b.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border/70 bg-card/50"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-background border border-border/60 flex items-center justify-center shrink-0">
                              <BadgeArtwork
                                badgeId={b.id}
                                tierIndex={Math.max(0, b.currentTierIndex)}
                                color={b.currentTierColor}
                                size="sm"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-foreground truncate">
                                {b.title}
                              </div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                {b.category} • {b.subtitle}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              disabled={idx === 0}
                              onClick={() => handleMoveOrder(b.id, -1)}
                              className="h-7 w-7 cursor-pointer"
                              title={t('Geser ke atas')}
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              disabled={idx === orderedCustomizeBadges.length - 1}
                              onClick={() => handleMoveOrder(b.id, 1)}
                              className="h-7 w-7 cursor-pointer"
                              title={t('Geser ke bawah')}
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </Button>
                            <Switch
                              checked={isVisible}
                              onCheckedChange={() => handleToggleVisible(b.id)}
                              aria-label={b.name}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="p-4 border-t border-border/70 flex items-center justify-between gap-2 bg-card/40 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDraftHiddenState([]);
                    setDraftOrderState(unlockedBadges.map((b) => b.id));
                  }}
                  className="text-xs gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('Reset Default')}</span>
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setMode('browse')}
                    className="text-xs cursor-pointer"
                  >
                    {t('Batal')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isSavingPrefs}
                    onClick={handleSaveCustomization}
                    className="text-xs font-semibold gap-1.5 cursor-pointer"
                  >
                    {isSavingPrefs ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>{t('Simpan')}</span>
                  </Button>
                </div>
              </div>
            </div>
          ) : activeBadge ? (
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 sm:p-7 space-y-5">
              {/* Top Hero Artwork & Title */}
              <div className="flex flex-col items-center text-center pt-1 space-y-2.5">
                <div className="relative flex items-center justify-center">
                  <div
                    className="absolute w-28 h-28 rounded-full blur-2xl opacity-35 pointer-events-none"
                    style={{ backgroundColor: activeBadge.currentTierColor }}
                  />
                  <BadgeArtwork
                    badgeId={activeBadge.id}
                    tierIndex={Math.max(0, activeBadge.currentTierIndex)}
                    color={activeBadge.currentTierColor}
                    size="hero"
                  />
                </div>

                {activeBadge.unlocked && activeBadge.tiers.length > 0 && (
                  <div className="text-xs font-semibold text-foreground/85">
                    {activeBadge.category}
                  </div>
                )}

                <h3 className="text-2xl sm:text-[26px] font-black tracking-wide uppercase text-foreground leading-none">
                  {activeBadge.title}
                </h3>

                <div className="flex items-center justify-center flex-wrap gap-1.5 text-xs text-muted-foreground">
                  <span>{activeBadge.subtitle}</span>
                  {rarityInfo && (
                    <>
                      <span>•</span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold tracking-wider',
                          rarityInfo.className,
                        )}
                      >
                        <span>{rarityInfo.symbol}</span>
                        <span>{t(rarityInfo.label)}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Inner Progress / Tiers / CTA Card */}
              <div className="rounded-2xl border border-border/70 bg-muted/35 p-4 sm:p-5 space-y-4">
                {showProgressCard && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-muted-foreground">
                      {t('Your progress')}
                    </div>
                    <div className="flex items-center gap-3">
                      <BadgeArtwork
                        badgeId={activeBadge.id}
                        tierIndex={Math.max(0, activeBadge.currentTierIndex)}
                        color={activeBadge.currentTierColor}
                        size="md"
                      />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="text-sm font-bold text-foreground">
                          {activeBadge.progress.remainingLabel}
                        </div>
                        <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-300"
                            style={{ width: `${Math.max(4, activeBadge.progress.percent)}%` }}
                          />
                        </div>
                      </div>
                      {activeBadge.nextTierId && (
                        <BadgeArtwork
                          badgeId={activeBadge.id}
                          tierIndex={activeBadge.currentTierIndex + 1}
                          color={activeBadge.nextTierColor || activeBadge.currentTierColor}
                          size="md"
                          locked
                        />
                      )}
                    </div>
                    <div className="h-px bg-border/60 pt-1" />
                  </div>
                )}

                {/* Description + Optional Action CTA */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    {activeBadge.id === 'legacy_account' && activeBadge.unlocked && (
                      <div className="text-[11px] font-semibold text-muted-foreground">
                        {t('Legacy Badge')}
                      </div>
                    )}
                    <p className="text-xs sm:text-[13px] font-semibold text-foreground/95 leading-relaxed">
                      {activeBadge.unlocked
                        ? activeBadge.description
                        : activeBadge.lockedDescription}
                    </p>
                  </div>

                  {!activeBadge.unlocked && activeBadge.actionLabel && activeBadge.actionType && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => navigateForBadgeAction(activeBadge.actionType, onClose)}
                      className={cn(
                        'shrink-0 h-9 px-4 text-xs font-bold cursor-pointer',
                        activeBadge.actionType === 'nectar' &&
                          'bg-gradient-to-r from-tier-nectar to-tier-nectar-end text-tier-nectar-foreground hover:opacity-95 shadow-[0_0_20px_hsl(var(--tier-nectar)/0.45)]',
                      )}
                    >
                      {t(activeBadge.actionLabel)}
                    </Button>
                  )}
                </div>

                {/* Tier Progression Grid */}
                {activeBadge.tiers.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-y-5 gap-x-2 pt-2">
                    {activeBadge.tiers.map((tier) => (
                      <div
                        key={tier.id}
                        className="w-[calc(50%-0.5rem)] sm:w-[calc(25%-0.5rem)] flex flex-col items-center text-center gap-1.5"
                      >
                        <div className="h-10 flex items-center justify-center">
                          <BadgeArtwork
                            badgeId={activeBadge.id}
                            tierIndex={tier.tierIndex}
                            color={tier.color}
                            size="md"
                            locked={!tier.unlocked}
                          />
                        </div>
                        <div
                          className={cn(
                            'text-xs font-bold leading-tight',
                            tier.unlocked ? 'text-foreground' : 'text-muted-foreground',
                          )}
                        >
                          {tier.name}
                        </div>
                        <div className="inline-flex items-center gap-1 text-[11px] text-muted-foreground leading-none">
                          {!tier.unlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                          <span>{tier.requirementLabel}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>,
    document.body,
  );
}

export function UserBadgesModal({
  open,
  onClose,
  userId,
  currentUser,
  initialBadgeId,
  initialMode = 'browse',
}: UserBadgesModalProps) {
  if (!open || typeof document === 'undefined') return null;
  const contentKey = `${userId || 'self'}-${initialBadgeId || 'default'}-${initialMode}`;
  return (
    <UserBadgesModalContent
      key={contentKey}
      onClose={onClose}
      userId={userId}
      currentUser={currentUser}
      initialBadgeId={initialBadgeId}
      initialMode={initialMode}
    />
  );
}

export function UserBadgesModalController({ currentUser }: { currentUser?: any }) {
  const [modalState, setModalState] = useState<{
    open: boolean;
    session: number;
    userId?: string;
    initialBadgeId?: BadgeId;
    mode?: 'browse' | 'customize';
  }>({ open: false, session: 0 });

  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<OpenBadgesModalDetail>).detail || {};
      setModalState((prev) => ({
        open: true,
        session: prev.session + 1,
        userId: detail.userId,
        initialBadgeId: detail.initialBadgeId,
        mode: detail.mode || 'browse',
      }));
    };
    window.addEventListener(OPEN_BADGES_MODAL_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_BADGES_MODAL_EVENT, onOpen);
  }, []);

  if (!modalState.open || typeof document === 'undefined') return null;

  return (
    <UserBadgesModalContent
      key={`modal-${modalState.session}`}
      onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
      userId={modalState.userId}
      currentUser={currentUser}
      initialBadgeId={modalState.initialBadgeId}
      initialMode={modalState.mode}
    />
  );
}
