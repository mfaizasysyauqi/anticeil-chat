export * from '@/shared/contracts/overlay/overlay';
export * from '@/features/overlay/domain/repositories/overlay-repository';
export * from '@/features/overlay/domain/usecases/resolve-overlay-widget-position';
export {
  OVERLAY_COMMAND_EVENT,
  desktopOverlayBridge,
  dispatchOverlayCommand,
  overlayApi,
  type OverlayCommandDetail,
} from '@/shared/api/overlay/overlay-api';
export { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';
export { useOverlaySettings } from '@/shared/hooks/overlay/use-overlay-settings';
export {
  AppOverlayController,
  type AppOverlayControllerProps,
  type LiveCallParticipantInfo,
  type OverlayNotificationItem,
} from '@/features/overlay/presentation/components/app-overlay-hud';
export {
  formatKeyboardEventToKeybind,
  matchesKeybindEvent,
  parseKeybind,
} from '@/shared/utils/keybind-utils';
