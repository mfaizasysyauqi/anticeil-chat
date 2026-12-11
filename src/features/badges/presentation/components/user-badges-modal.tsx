import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { OPEN_BADGES_MODAL_EVENT } from '@/features/badges/data/datasources/badges-api';
import type { BadgeId, OpenBadgesModalDetail } from '@/features/badges/domain/entities/index';
import { useUserBadgesModal } from '@/features/badges/presentation/components/use-user-badges-modal';
import { BadgesDirectoryPane } from '@/features/badges/presentation/components/badges-directory-pane';
import { BadgesCustomizePane } from '@/features/badges/presentation/components/badges-customize-pane';
import { BadgeDetailPane } from '@/features/badges/presentation/components/badge-detail-pane';

export interface UserBadgesModalProps {
  open: boolean;
  onClose: () => void;
  userId?: string | null;
  currentUser?: any;
  initialBadgeId?: BadgeId;
  initialMode?: 'browse' | 'customize';
}

function UserBadgesModalContent({
  onClose,
  userId,
  currentUser,
  initialBadgeId,
  initialMode = 'browse',
}: Omit<UserBadgesModalProps, 'open'>) {
  const { t } = useTranslation();
  const {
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
    isSavingPrefs,
    handleSelectBadge,
    handleToggleVisible,
    handleMoveOrder,
    handleSaveCustomization,
    handleResetDefaults,
  } = useUserBadgesModal({ onClose, userId, currentUser, initialBadgeId, initialMode });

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
        <BadgesDirectoryPane
          isSelf={isSelf}
          isLoading={isLoading}
          badges={badges}
          unlockedBadges={unlockedBadges}
          lockedBadges={lockedBadges}
          activeBadgeId={activeBadge?.id}
          mode={mode}
          onSelectBadge={handleSelectBadge}
          onToggleMode={() => setMode((m) => (m === 'customize' ? 'browse' : 'customize'))}
          onClose={onClose}
        />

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
            <BadgesCustomizePane
              previewCustomizedBadges={previewCustomizedBadges}
              orderedCustomizeBadges={orderedCustomizeBadges}
              draftHidden={draftHidden}
              isSavingPrefs={isSavingPrefs}
              onMoveOrder={handleMoveOrder}
              onToggleVisible={handleToggleVisible}
              onReset={handleResetDefaults}
              onCancel={() => setMode('browse')}
              onSave={handleSaveCustomization}
            />
          ) : activeBadge ? (
            <BadgeDetailPane activeBadge={activeBadge} onClose={onClose} />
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
