import {
  desktopOverlayBridge,
  overlayApi,
} from '@/shared/api/overlay/overlay-api';
import type { OverlayRepository } from '../../domain/repositories/overlay-repository';

export const overlayRepository: OverlayRepository = {
  getReports: () => overlayApi.getReports(),
  submitReport: (payload) => overlayApi.submitReport(payload),
  isDesktopRuntime: () => desktopOverlayBridge.isDesktopRuntime(),
  setAlwaysOnTop: (alwaysOnTop) => desktopOverlayBridge.setAlwaysOnTop(alwaysOnTop),
  sendNativeNotification: (title, body) =>
    desktopOverlayBridge.sendNativeNotification(title, body),
};

