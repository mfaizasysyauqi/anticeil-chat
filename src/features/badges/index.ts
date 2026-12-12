export {
  BADGES_UPDATED_EVENT,
  OPEN_BADGES_MODAL_EVENT,
  badgesApi,
  emitBadgesUpdated,
  openBadgesModal,
} from '@/shared/api/badges/badges-api';
export { useUserBadges } from '@/shared/hooks/use-user-badges';
export { useBadgeTelemetryHeartbeat } from '@/shared/hooks/use-badge-telemetry';
export { BadgeArtwork } from '@/shared/ui/badges/badge-artwork';
export { UserBadgeStrip } from '@/shared/ui/badges/user-badge-strip';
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
} from '@/shared/contracts/badges/index';
