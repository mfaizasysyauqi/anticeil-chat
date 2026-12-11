export {
  BADGES_UPDATED_EVENT,
  OPEN_BADGES_MODAL_EVENT,
  badgesApi,
  emitBadgesUpdated,
  openBadgesModal,
} from '@/features/badges/data/datasources/badges-api';
export { useUserBadges } from '@/features/badges/presentation/hooks/use-user-badges';
export { useBadgeTelemetryHeartbeat } from '@/features/badges/presentation/hooks/use-badge-telemetry';
export { BadgeArtwork } from '@/features/badges/presentation/components/badge-artwork';
export { UserBadgeStrip } from '@/features/badges/presentation/components/user-badge-strip';
export { UserBadgesModal, UserBadgesModalController } from '@/features/badges/presentation/components/user-badges-modal';
export type {
  BadgeActionType,
  BadgeId,
  BadgeRarity,
  BadgeTierItem,
  EvaluatedBadgeProgress,
  OpenBadgesModalDetail,
  UserBadgeItem,
  UserBadgesSummary,
} from '@/features/badges/domain/entities/index';
