export interface LiveLocationShare {
  id: string;
  channelId: string;
  userId: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  startedAt: string;
  updatedAt: string;
  expiresAt: string;
  ended?: boolean;
}

export interface LiveLocationStartPayload {
  latitude: number;
  longitude: number;
  accuracy?: number;
  durationMinutes: number;
}

export const LIVE_LOCATION_DURATIONS = [
  { minutes: 1, label: '1 menit' },
  { minutes: 15, label: '15 menit' },
  { minutes: 60, label: '1 jam' },
  { minutes: 480, label: '8 jam' },
] as const;
