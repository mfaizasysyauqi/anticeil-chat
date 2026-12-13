import {
  desktopOverlayBridge,
  isOverlayWindowMode,
  buildOverlayWindowUrl,
  overlayApi,
} from '@/shared/api/overlay/overlay-api';
import type { OverlayRepository } from '../../domain/repositories/overlay-repository';

export const overlayRepository: OverlayRepository = {
  getReports: () => overlayApi.getReports(),
  submitReport: (payload) => overlayApi.submitReport(payload),
  isDesktopRuntime: () => desktopOverlayBridge.isDesktopRuntime(),
  isOverlayWindow: () => isOverlayWindowMode(),
  buildOverlayUrl: () => buildOverlayWindowUrl(),
  setAlwaysOnTop: (alwaysOnTop) => desktopOverlayBridge.setAlwaysOnTop(alwaysOnTop),
  sendNativeNotification: (title, body) =>
    desktopOverlayBridge.sendNativeNotification(title, body),
  showOverlayWindow: (url) => desktopOverlayBridge.showOverlayWindow(url),
  setOverlayWindowVisible: (visible) =>
    desktopOverlayBridge.setOverlayWindowVisible(visible),
  setClickThrough: (clickThrough) => desktopOverlayBridge.setClickThrough(clickThrough),
  setOverlayRegions: (regions, active) =>
    desktopOverlayBridge.setOverlayRegions(regions, active),
  setOverlayAlwaysOnTop: (alwaysOnTop) =>
    desktopOverlayBridge.setOverlayAlwaysOnTop(alwaysOnTop),
  registerOverlayShortcut: (accelerator) =>
    desktopOverlayBridge.registerOverlayShortcut(accelerator),
  listRunningProcesses: () => desktopOverlayBridge.listRunningProcesses(),
  listOverlayMonitors: () => desktopOverlayBridge.listOverlayMonitors(),
  setOverlayMonitor: (index) => desktopOverlayBridge.setOverlayMonitor(index),
  startGameRecording: (processName) =>
    desktopOverlayBridge.startGameRecording(processName),
  stopGameRecording: () => desktopOverlayBridge.stopGameRecording(),
  captureGameWindowFrame: (processName) =>
    desktopOverlayBridge.captureGameWindowFrame(processName),
  appendRecordingChunk: (fileName, base64Chunk) =>
    desktopOverlayBridge.appendRecordingChunk(fileName, base64Chunk),
  onOverlayHotkey: (handler) => desktopOverlayBridge.onOverlayHotkey(handler),
  emitOverlayContext: (context) => desktopOverlayBridge.emitOverlayContext(context),
  onOverlayContext: (handler) => desktopOverlayBridge.onOverlayContext(handler),
  emitOverlayAction: (action) => desktopOverlayBridge.emitOverlayAction(action),
  onOverlayAction: (handler) => desktopOverlayBridge.onOverlayAction(handler),
  emitOverlayCommand: (command) => desktopOverlayBridge.emitOverlayCommand(command),
  onOverlayCommand: (handler) => desktopOverlayBridge.onOverlayCommand(handler),
  emitOverlayNotification: (notification) =>
    desktopOverlayBridge.emitOverlayNotification(notification),
  onOverlayNotification: (handler) =>
    desktopOverlayBridge.onOverlayNotification(handler),
  emitOverlayFrame: (frame) => desktopOverlayBridge.emitOverlayFrame(frame),
  onOverlayFrame: (handler) => desktopOverlayBridge.onOverlayFrame(handler),
};
