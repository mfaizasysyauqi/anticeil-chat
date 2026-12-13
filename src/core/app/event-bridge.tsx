import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { eventBus } from '@/core/events/eventBus';

/**
 * Jembatan event bus untuk UI global: menerjemahkan event realtime menjadi
 * notifikasi, dan mengeksekusi permintaan toast. Tidak ada fitur yang diimpor
 * langsung; semuanya lewat kontrak `AppEventMap`.
 */
export function EventBridge() {
  const wasDisconnected = useRef(false);

  useEffect(() => {
    const unsubscribeToast = eventBus.on('toast:show', ({ level, message }) => {
      const notify =
        level === 'error'
          ? toast.error
          : level === 'warning'
            ? toast.warning
            : level === 'success'
              ? toast.success
              : toast.info;
      notify(message);
    });

    const unsubscribeDisconnected = eventBus.on('realtime:disconnected', ({ reason }) => {
      wasDisconnected.current = true;
      eventBus.emit('toast:show', {
        level: 'warning',
        message: `Koneksi realtime terputus (${reason}). Menyambung ulang...`,
      });
    });

    const unsubscribeConnected = eventBus.on('realtime:connected', () => {
      if (!wasDisconnected.current) return;
      wasDisconnected.current = false;
      eventBus.emit('toast:show', {
        level: 'success',
        message: 'Koneksi realtime tersambung kembali.',
      });
    });

    const unsubscribeAutomod = eventBus.on('automod:incident', ({ rule, keyword }) => {
      eventBus.emit('toast:show', {
        level: 'warning',
        message: `[Peringatan Keamanan] ${rule ?? 'AutoMod'}: ${keyword ?? 'pelanggaran terdeteksi'}.`,
      });
    });

    return () => {
      unsubscribeToast();
      unsubscribeDisconnected();
      unsubscribeConnected();
      unsubscribeAutomod();
    };
  }, []);

  return null;
}
