import { useState, useEffect, useRef, useCallback } from 'react';
import type { ChangeEvent } from 'react';
import QRCode from 'qrcode';
import { resolveCssVarHex } from '@/shared/utils/color';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';

type QrMode = 'none' | 'show' | 'scan';

interface UseAddFriendQrParams {
  open: boolean;
  qrMode: QrMode;
  setQrMode: (mode: QrMode) => void;
  myQrPayload: string;
  performSearch: (rawTerm: string) => Promise<void>;
  extractFriendHandle: (raw: string) => string;
}

export function useAddFriendQr({
  open,
  qrMode,
  setQrMode,
  myQrPayload,
  performSearch,
  extractFriendHandle,
}: UseAddFriendQrParams) {
  const { t } = useTranslation();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrCopied, setQrCopied] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualQrInput, setManualQrInput] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setQrMode('none');
      stopCamera();
      return;
    }
    if (qrMode !== 'show') return;
    let active = true;
    QRCode.toDataURL(myQrPayload, {
      width: 220,
      margin: 2,
      color: { dark: resolveCssVarHex('--qr-fg', '#111827'), light: resolveCssVarHex('--qr-bg', '#ffffff') },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [open, qrMode, myQrPayload, stopCamera, setQrMode]);

  useEffect(() => {
    if (!open || qrMode !== 'scan') {
      stopCamera();
      return;
    }

    let cancelled = false;
    let rafId = 0;
    setScanError(null);

    const startScanner = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanError(t('Kamera tidak tersedia di browser ini. Unggah gambar QR atau tempel kode teman di bawah.'));
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const BarcodeDetectorCtor = (window as any).BarcodeDetector;
        if (!BarcodeDetectorCtor) {
          setScanError(t('Pemindaian kamera otomatis belum didukung browser ini. Unggah gambar QR atau tempel kode teman.'));
          return;
        }
        const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });

        const tick = async () => {
          if (cancelled) return;
          if (videoRef.current && videoRef.current.readyState >= 2) {
            try {
              const codes = await detector.detect(videoRef.current);
              const raw = codes?.[0]?.rawValue;
              if (raw) {
                const handle = extractFriendHandle(raw);
                if (handle) {
                  stopCamera();
                  toast.success(t('QR Code terbaca! Mencari akun...'));
                  void performSearch(handle);
                  return;
                }
              }
            } catch {
              // Ignore single-frame detection errors
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setScanError(t('Izin kamera ditolak atau kamera tidak ditemukan. Unggah gambar QR atau tempel kode teman.'));
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [open, qrMode, stopCamera, performSearch, t, extractFriendHandle]);

  const handleScanImageFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const BarcodeDetectorCtor = (window as any).BarcodeDetector;
    if (!BarcodeDetectorCtor) {
      toast.error(t('Browser belum mendukung baca QR dari gambar. Silakan tempel kode/tautan teman.'));
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      bitmap.close?.();
      const raw = codes?.[0]?.rawValue;
      if (!raw) {
        toast.error(t('QR Code tidak ditemukan pada gambar tersebut.'));
        return;
      }
      const handle = extractFriendHandle(raw);
      if (handle) {
        toast.success(t('QR Code terbaca! Mencari akun...'));
        await performSearch(handle);
      }
    } catch {
      toast.error(t('Gagal membaca gambar QR Code.'));
    }
  };

  return {
    qrDataUrl,
    qrCopied,
    setQrCopied,
    scanError,
    manualQrInput,
    setManualQrInput,
    videoRef,
    fileInputRef,
    handleScanImageFile,
  };
}

export type { QrMode };
