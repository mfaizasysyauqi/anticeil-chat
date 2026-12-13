import type {
  OverlayActionPayload,
  OverlayCommandDetail,
  OverlayContextPayload,
  OverlayGameCaptureFrame,
  OverlayMediaFrame,
  OverlayMonitorInfo,
  OverlayNotificationPayload,
  OverlayReportItem,
} from '@/shared/contracts/overlay/overlay';

export interface SubmitOverlayReportInput {
  category: string;
  title: string;
  description: string;
  diagnostics?: Record<string, unknown>;
}

export interface OverlayRepository {
  getReports: () => Promise<OverlayReportItem[]>;
  submitReport: (
    payload: SubmitOverlayReportInput,
  ) => Promise<{ success: boolean; report?: OverlayReportItem }>;
  isDesktopRuntime: () => boolean;
  isOverlayWindow: () => boolean;
  buildOverlayUrl: () => string;
  setAlwaysOnTop: (alwaysOnTop: boolean) => Promise<boolean>;
  sendNativeNotification: (title: string, body: string) => Promise<boolean>;
  showOverlayWindow: (url: string) => Promise<boolean>;
  setOverlayWindowVisible: (visible: boolean) => Promise<boolean>;
  setClickThrough: (clickThrough: boolean) => Promise<boolean>;
  setOverlayRegions: (regions: number[][], active: boolean) => Promise<boolean>;
  setOverlayAlwaysOnTop: (alwaysOnTop: boolean) => Promise<boolean>;
  registerOverlayShortcut: (accelerator: string) => Promise<boolean>;
  listRunningProcesses: () => Promise<string[]>;
  listOverlayMonitors: () => Promise<OverlayMonitorInfo[]>;
  setOverlayMonitor: (index: number) => Promise<boolean>;
  startGameRecording: (processName: string) => Promise<string | null>;
  stopGameRecording: () => Promise<string | null>;
  captureGameWindowFrame: (
    processName: string,
  ) => Promise<OverlayGameCaptureFrame | null>;
  appendRecordingChunk: (fileName: string, base64Chunk: string) => Promise<string | null>;
  onOverlayHotkey: (handler: () => void) => () => void;
  emitOverlayContext: (context: OverlayContextPayload) => void;
  onOverlayContext: (handler: (context: OverlayContextPayload) => void) => () => void;
  emitOverlayAction: (action: OverlayActionPayload) => void;
  onOverlayAction: (handler: (action: OverlayActionPayload) => void) => () => void;
  emitOverlayCommand: (command: OverlayCommandDetail) => void;
  onOverlayCommand: (handler: (command: OverlayCommandDetail) => void) => () => void;
  emitOverlayNotification: (notification: OverlayNotificationPayload) => void;
  onOverlayNotification: (
    handler: (notification: OverlayNotificationPayload) => void,
  ) => () => void;
  emitOverlayFrame: (frame: OverlayMediaFrame) => void;
  onOverlayFrame: (handler: (frame: OverlayMediaFrame) => void) => () => void;
}
