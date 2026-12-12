import type { OverlayReportItem } from '@/shared/contracts/overlay/overlay';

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
  setAlwaysOnTop: (alwaysOnTop: boolean) => Promise<boolean>;
  sendNativeNotification: (title: string, body: string) => Promise<boolean>;
}
