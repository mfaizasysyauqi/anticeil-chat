import type {
  CreateOverlayReportPayload,
  OverlayReportRecord,
} from '../entities/overlay.types';

export interface OverlayRepository {
  ensureOverlaySchema: () => Promise<void>;
  getUserOverlayReports: (userId: string) => Promise<OverlayReportRecord[]>;
  createOverlayReport: (
    userId: string,
    payload: CreateOverlayReportPayload
  ) => Promise<OverlayReportRecord>;
}
