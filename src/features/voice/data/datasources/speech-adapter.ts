export type CopilotPlatform = 'tauri' | 'web';

export interface TauriAudioDeviceInfo {
  id: string;
  name: string;
  direction: 'input' | 'output' | 'loopback';
  isVirtual: boolean;
  isDefault: boolean;
}

export interface CopilotWsCallbacks {
  onConnected?: (info: { userId: string; planTier: string; dewMinutesRemaining: number }) => void;
  onSessionReady?: (payload: any) => void;
  onQuotaUpdate?: (quota: {
    dewMinutesRemaining: number;
    warmupSecondsRemaining: number | null;
    freeTrialRemainingSeconds: number;
    exhausted: boolean;
    code: string | null;
  }) => void;
  onQuotaExhausted?: (code: string) => void;
  onInterviewerTranscript?: (payload: {
    turnId: string;
    original: string;
    translatedId: string;
    latencyMs: number;
  }) => void;
  onCvSuggestionBullets?: (payload: {
    turnId: string;
    bullets: string[];
    model?: string;
    latencyMs: number;
  }) => void;
  onApplicantTranscript?: (payload: {
    turnId: string;
    sourceText: string;
    translatedText: string;
    latencyMs: number;
  }) => void;
  onDubbedAudioChunk?: (payload: {
    turnId: string;
    subtitle: string;
    audioBase64: string | null;
    audioMimeType: string | null;
    ttsProvider: string;
    fallbackToBrowser: boolean;
    voiceId: string;
  }) => void;
  onConnectionStateChange?: (connected: boolean) => void;
  onError?: (message: string) => void;
}

export interface SpeechEngineAdapter {
  readonly platform: CopilotPlatform;
  speakText(text: string, lang?: string): Promise<void>;
  stopSpeaking(): void;
  playAudioBase64(base64: string, mimeType?: string): Promise<void>;
}

export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  return Boolean(w.__TAURI_INTERNALS__ || w.__TAURI__);
}

export function hasWebSpeechRecognition(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export async function getBrowserFingerprintHash(): Promise<string> {
  if (typeof window === 'undefined') return 'ssr-device';
  const stored = localStorage.getItem('anticeil_copilot_device_hash');
  if (stored && /^[a-f0-9]{64}$/i.test(stored)) return stored;

  const raw = [
    navigator.userAgent || '',
    navigator.language || '',
    String(navigator.hardwareConcurrency || ''),
    String(screen?.width || ''),
    String(screen?.height || ''),
    Intl.DateTimeFormat().resolvedOptions().timeZone || '',
  ].join('|');

  let hex = '';
  if (window.crypto?.subtle) {
    const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
    hex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } else {
    // Deterministic fallback hash if subtle crypto unavailable on non-HTTPS localhost
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    hex = Math.abs(h).toString(16).padStart(64, '0');
  }
  localStorage.setItem('anticeil_copilot_device_hash', hex);
  return hex;
}

/**
 * Browser Web Speech API adapter for zero-cost local Warm-up mode & audio fallback.
 */
export class WebSpeechAdapter implements SpeechEngineAdapter {
  readonly platform: CopilotPlatform = isTauriRuntime() ? 'tauri' : 'web';
  private recognition: any = null;
  private currentAudio: HTMLAudioElement | null = null;
  private isListening = false;

  startRecognition(options: {
    lang: string;
    onTranscript: (text: string, isFinal: boolean) => void;
    onError?: (err: string) => void;
  }): boolean {
    if (!hasWebSpeechRecognition()) {
      options.onError?.('Browser Web Speech API tidak tersedia.');
      return false;
    }
    this.stopRecognition();
    const w = window as any;
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    const rec = new Rec();
    rec.lang = options.lang || 'id-ID';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (ev: any) => {
      let interim = '';
      let finalStr = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const chunk = ev.results[i][0]?.transcript || '';
        if (ev.results[i].isFinal) finalStr += chunk + ' ';
        else interim += chunk;
      }
      if (interim.trim()) options.onTranscript(interim.trim(), false);
      if (finalStr.trim()) options.onTranscript(finalStr.trim(), true);
    };

    rec.onerror = (ev: any) => {
      if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
        options.onError?.(String(ev.error));
      }
    };

    rec.onend = () => {
      if (this.isListening) {
        try {
          rec.start();
        } catch {}
      }
    };

    this.isListening = true;
    this.recognition = rec;
    try {
      rec.start();
      return true;
    } catch {
      this.isListening = false;
      return false;
    }
  }

  stopRecognition(): void {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {}
      this.recognition = null;
    }
  }

  speakText(text: string, lang = 'en-US'): Promise<void> {
    if (typeof window === 'undefined' || !window.speechSynthesis || !text.trim()) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang;
        utter.rate = 1.02;
        const voices = window.speechSynthesis.getVoices();
        const prefix = lang.split('-')[0].toLowerCase();
        const match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
        if (match) utter.voice = match;
        utter.onend = () => resolve();
        utter.onerror = () => resolve();
        window.speechSynthesis.speak(utter);
      } catch {
        resolve();
      }
    });
  }

  stopSpeaking(): void {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {}
      this.currentAudio = null;
    }
  }

  async playAudioBase64(base64: string, mimeType = 'audio/mpeg'): Promise<void> {
    if (!base64) return;
    this.stopSpeaking();
    const audio = new Audio(`data:${mimeType};base64,${base64}`);
    this.currentAudio = audio;
    await new Promise<void>((resolve) => {
      audio.onended = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve();
      };
      audio.onerror = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve();
      };
      audio.play().catch(() => resolve());
    });
  }
}

/**
 * Tauri Desktop bridge invoking Rust commands for stealth content protection,
 * hardware device hash anti-abuse lock, WASAPI system loopback, and Virtual Mic routing.
 */
export class TauriDesktopAdapter extends WebSpeechAdapter {
  private async invokeCmd<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
    if (!isTauriRuntime()) return null;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<T>(cmd, args);
    } catch {
      return null;
    }
  }

  async getDeviceHardwareHash(): Promise<string> {
    const nativeHash = await this.invokeCmd<string>('get_device_hardware_hash');
    if (nativeHash && /^[a-f0-9]{64}$/i.test(nativeHash)) {
      return nativeHash;
    }
    return getBrowserFingerprintHash();
  }

  async setStealthMode(enabled: boolean): Promise<boolean> {
    const res = await this.invokeCmd<boolean>('set_stealth_mode', { enabled });
    return res === true;
  }

  async listAudioDevices(): Promise<TauriAudioDeviceInfo[]> {
    const devices = await this.invokeCmd<TauriAudioDeviceInfo[]>('list_audio_devices');
    return Array.isArray(devices) ? devices : [];
  }

  async startSystemLoopback(deviceId?: string): Promise<boolean> {
    const res = await this.invokeCmd<{ started?: boolean }>('start_system_loopback', {
      deviceId: deviceId || null,
    });
    return Boolean(res?.started);
  }

  async routeTtsToVirtualMic(payload: {
    audioBase64?: string;
    text?: string;
    deviceId?: string;
  }): Promise<boolean> {
    const res = await this.invokeCmd<{ routed?: boolean }>('route_tts_to_virtual_mic', {
      audioBase64: payload.audioBase64 || null,
      text: payload.text || null,
      deviceId: payload.deviceId || null,
    });
    if (res?.routed) return true;
    if (payload.audioBase64) {
      await this.playAudioBase64(payload.audioBase64);
      return true;
    }
    return false;
  }
}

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
        ? localStorage.getItem('token') || localStorage.getItem('ap_token') || ''
        : '';
    return `${wsBase}/api/ws/copilot?token=${encodeURIComponent(token)}`;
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

export function createSpeechEngineAdapter(): CloudLiveAdapter {
  return new CloudLiveAdapter();
}
