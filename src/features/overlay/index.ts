export * from '@/features/overlay/domain/entities/overlay';
export * from '@/features/overlay/domain/repositories/overlay-repository';
export * from '@/features/overlay/domain/usecases/resolve-overlay-widget-position';
export {
  OVERLAY_COMMAND_EVENT,
  desktopOverlayBridge,
  dispatchOverlayCommand,
  overlayApi,
  type OverlayCommandDetail,
} from '@/features/overlay/data/datasources/overlay-api';
export { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';
export { useOverlaySettings } from '@/features/overlay/presentation/hooks/use-overlay-settings';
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
} from './utils/keybind-utils';
