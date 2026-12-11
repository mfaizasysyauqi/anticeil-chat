export interface OverlayReportItem {
  id: string;
  userId: string;
  category: string;
  title: string;
  description: string;
  diagnostics: Record<string, unknown>;
  status: string;
  createdAt: string;
}

export interface OverlayWidgetPosition {
  x: number;
  y: number;
}
