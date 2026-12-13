/**
 * Typed Event Bus lintas fitur (API ala `mitt`, tanpa dependency tambahan).
 *
 * Fitur tidak boleh mengimpor komponen/presentation fitur lain; gunakan bus ini
 * untuk sinyal lintas fitur (auth 401, audio WebRTC -> copilot, toast, bridge Rust).
 */

export type AppEventMap = {
  // auth & session
  'auth:unauthorized': { status: number; path?: string };
  'auth:session-changed': { userId: string | null };

  // UI global
  'toast:show': { level: 'info' | 'success' | 'warning' | 'error'; message: string };

  // realtime / socket
  'realtime:connected': { sid: string };
  'realtime:disconnected': { reason: string };
  'presence:updated': { userId?: string; status?: string };

  // notifikasi
  'notifications:new': { id: string };
  'notifications:read': { id?: string; all?: boolean };
  'notifications:deleted': { id?: string; all?: boolean };

  // automod & badge
  'automod:incident': { hubId?: string; rule?: string; keyword?: string };
  'badges:updated': { userId?: string };

  // voice -> copilot
  'voice:audio-frame': { channelId: string; speakerId: string; rms: number };
  'copilot:transcript': { sessionId: string; text: string; lang: string };

  // Rust compute bridge
  'rust:compute-request': { id: string; op: string; payload: unknown };
  'rust:compute-result': { id: string; ok: boolean; data?: unknown; error?: string };
};

type Handler<T> = (payload: T) => void;
type AnyHandler = (payload: never) => void;

class TypedEventBus<Events extends Record<string, unknown>> {
  private handlers = new Map<keyof Events, Set<AnyHandler>>();

  on<K extends keyof Events>(event: K, handler: Handler<Events[K]>): () => void {
    const set = this.handlers.get(event) ?? new Set<AnyHandler>();
    set.add(handler as AnyHandler);
    this.handlers.set(event, set);
    return () => this.off(event, handler);
  }

  once<K extends keyof Events>(event: K, handler: Handler<Events[K]>): () => void {
    const unsubscribe = this.on(event, (payload) => {
      unsubscribe();
      handler(payload);
    });
    return unsubscribe;
  }

  off<K extends keyof Events>(event: K, handler: Handler<Events[K]>): void {
    const set = this.handlers.get(event);
    if (!set) return;
    set.delete(handler as AnyHandler);
    if (set.size === 0) this.handlers.delete(event);
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;

    for (const handler of [...set]) {
      try {
        handler(payload as never);
      } catch (error) {
        console.error(`[eventBus] handler untuk "${String(event)}" gagal`, error);
      }
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}

export const eventBus = new TypedEventBus<AppEventMap>();
