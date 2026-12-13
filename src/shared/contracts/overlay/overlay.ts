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

export interface OverlayCallParticipant {
  socketId?: string;
  userId?: string;
  userName?: string;
  userAvatar?: string | null;
  hasVideo?: boolean;
  hasAudio?: boolean;
  isScreenSharing?: boolean;
  isSpeaking?: boolean;
}

export interface OverlayMonitorInfo {
  index: number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface OverlayGameCaptureFrame {
  width: number;
  height: number;
  jpegBase64: string;
  windowTitle: string;
  processName: string;
  source?: 'wgc' | 'bitblt';
}

export interface OverlayMediaFrame {
  id: string;
  kind: 'camera' | 'screen';
  userName?: string;
  dataUrl: string;
  width: number;
  height: number;
}

export type OverlayNotificationCategory =
  | 'messages'
  | 'welcome'
  | 'go-live'
  | 'game-activity'
  | 'now-playing';

export interface OverlayNotificationPayload {
  category: OverlayNotificationCategory;
  title: string;
  body: string;
  channelId?: string;
}

export interface OverlayChatMessage {
  id: string;
  senderId?: string;
  senderName?: string;
  content: string;
}

export interface OverlayContextPayload {
  colonyId?: string | null;
  channelId?: string | null;
  callChannelId?: string | null;
  isMuted?: boolean;
  isDeafened?: boolean;
  participants?: OverlayCallParticipant[];
  recentMessages?: OverlayChatMessage[];
}

export type OverlayCommandDetail =
  | { type: 'toggle-lock' }
  | { type: 'open-unlocked' }
  | { type: 'lock-hud' }
  | { type: 'close-hud' }
  | { type: 'focus-chat' }
  | {
      type: 'test-notification';
      category?: OverlayNotificationCategory;
      title?: string;
      body?: string;
    };

export type OverlayActionPayload =
  | { type: 'toggle-mute' }
  | { type: 'toggle-deafen' }
  | { type: 'end-call' }
  | { type: 'return-to-call' }
  | { type: 'select-channel'; channelId: string }
  | { type: 'open-registered-games' }
  | { type: 'open-overlay-settings' }
  | { type: 'send-chat'; content: string }
  | { type: 'overlay-ready' };
