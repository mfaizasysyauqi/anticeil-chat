export interface ParsedCvSummary {
  headline: string;
  skills: string[];
  roles: string[];
  projects: string[];
  metrics: string[];
  summaryText: string;
  rawExcerpt: string;
  fileName?: string;
  updatedAt: string;
}
