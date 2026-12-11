export interface OverlayReportRecord {
  id: string;
  userId: string;
  category: string;
  title: string;
  description: string;
  diagnostics: Record<string, unknown>;
  status: string;
  createdAt: string;
}

export interface CreateOverlayReportPayload {
  category?: string;
  title?: string;
  description?: string;
  diagnostics?: Record<string, unknown>;
}
