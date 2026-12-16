import { getAuthToken } from '@/core/network/auth-token';
import type { CopilotWsCallbacks } from './speech-adapter-types';
import { TauriDesktopAdapter } from './speech-adapter-tauri';

/**
 * Cloud real-time WebSocket adapter streaming /ws/copilot audio & telemetry.
 */
export class CloudLiveAdapter extends TauriDesktopAdapter {
  private ws: WebSocket | null = null;
  private callbacks: CopilotWsCallbacks = {};
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldStayConnected = false;
  private pendingMessages: string[] = [];

  connect(callbacks: CopilotWsCallbacks): void {
    this.callbacks = callbacks;
    this.shouldStayConnected = true;
    this.openSocket();
  }

  private buildWsUrl(): string {
    const apiBase =
      (import.meta.env.VITE_API_URL as string | undefined) ||
      (typeof window !== 'undefined' ? window.location.origin : '');
    const wsBase = apiBase.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:').replace(/\/+$/, '');
    const token =
      typeof window !== 'undefined'
        ? getAuthToken() || ''
        : '';
    const query = token ? `?token=${encodeURIComponent(token)}` : '';
    return `${wsBase}/api/ws/copilot${query}`;
  }

  private openSocket(): void {
    if (typeof WebSocket === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    try {
      const ws = new WebSocket(this.buildWsUrl());
      this.ws = ws;

      ws.onopen = () => {
        this.callbacks.onConnectionStateChange?.(true);
        while (this.pendingMessages.length > 0 && ws.readyState === WebSocket.OPEN) {
          const item = this.pendingMessages.shift();
          if (item) ws.send(item);
        }
      };

      ws.onclose = () => {
        this.callbacks.onConnectionStateChange?.(false);
        this.ws = null;
        if (this.shouldStayConnected) {
          this.reconnectTimer = setTimeout(() => this.openSocket(), 2500);
        }
      };

      ws.onerror = () => {
        this.callbacks.onConnectionStateChange?.(false);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data || '{}'));
          switch (msg.type) {
            case 'connected':
              this.callbacks.onConnected?.(msg);
              break;
            case 'session_ready':
              this.callbacks.onSessionReady?.(msg);
              break;
            case 'quota_update':
              this.callbacks.onQuotaUpdate?.(msg);
              break;
            case 'quota_exhausted':
              this.callbacks.onQuotaExhausted?.(String(msg.code || 'EXHAUSTED'));
              break;
            case 'interviewer_transcript':
              this.callbacks.onInterviewerTranscript?.(msg);
              break;
            case 'cv_suggestion_bullets':
              this.callbacks.onCvSuggestionBullets?.(msg);
              break;
            case 'applicant_transcript':
              this.callbacks.onApplicantTranscript?.(msg);
              break;
            case 'dubbed_audio_chunk':
              this.callbacks.onDubbedAudioChunk?.(msg);
              break;
            default:
              break;
          }
        } catch {}
      };
    } catch {
      this.callbacks.onConnectionStateChange?.(false);
    }
  }

  disconnect(): void {
    this.shouldStayConnected = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.pendingMessages = [];
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this.callbacks.onConnectionStateChange?.(false);
  }

  get isConnected(): boolean {
    return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  sendJson(payload: Record<string, unknown>): void {
    const serialized = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(serialized);
    } else if (this.shouldStayConnected) {
      this.pendingMessages.push(serialized);
      if (this.pendingMessages.length > 20) this.pendingMessages.shift();
    }
  }

  sendSessionInit(payload: Record<string, unknown>): void {
    this.sendJson({ type: 'session_init', ...payload });
  }

  sendHeartbeat(deltaSeconds = 5, mode?: string): void {
    this.sendJson({ type: 'heartbeat', deltaSeconds, mode });
  }

  sendInterviewerAudio(payload: {
    audioBase64?: string;
    mimeType?: string;
    textOverride?: string;
    mode?: string;
    answerLanguage?: 'id' | 'en';
    targetRole?: string;
    interviewerLang?: string;
  }): void {
    this.sendJson({ type: 'interviewer_audio', turnId: `turn_${Date.now()}`, ...payload });
  }

  sendApplicantAudio(payload: {
    audioBase64?: string;
    mimeType?: string;
    textOverride?: string;
    mode?: string;
    sourceLang?: string;
    targetLang?: string;
    voiceId?: string;
    dubEnabled?: boolean;
  }): void {
    this.sendJson({ type: 'applicant_audio', turnId: `app_${Date.now()}`, ...payload });
  }
}
