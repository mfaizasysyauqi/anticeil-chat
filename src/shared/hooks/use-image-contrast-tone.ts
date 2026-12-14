import { useEffect, useState } from 'react';

export type ContrastTone = 'dark' | 'light' | null;

const toneCache = new Map<string, ContrastTone>();

function sampleImageContrastTone(src: string): Promise<ContrastTone> {
  if (toneCache.has(src)) {
    return Promise.resolve(toneCache.get(src) ?? null);
  }
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 16;
        const h = 8;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        const sx = Math.floor(img.naturalWidth * 0.2);
        const sy = Math.floor(img.naturalHeight * 0.2);
        const sw = Math.max(1, Math.floor(img.naturalWidth * 0.55));
        const sh = Math.max(1, Math.floor(img.naturalHeight * 0.6));
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;

        let lumSum = 0;
        let weightSum = 0;
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3] / 255;
          if (a < 0.25) continue;
          const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
          lumSum += lum * a;
          weightSum += a;
        }

        const avgAlpha = weightSum / (w * h);
        const result: ContrastTone =
          avgAlpha < 0.25 ? null : lumSum / weightSum > 0.55 ? 'light' : 'dark';
        toneCache.set(src, result);
        resolve(result);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function useImageContrastTone(src?: string | null): ContrastTone {
  const [tone, setTone] = useState<ContrastTone>(() => {
    if (!src) return null;
    return toneCache.has(src) ? (toneCache.get(src) ?? null) : 'dark';
  });

  useEffect(() => {
    if (!src) {
      setTone(null);
      return;
    }
    let cancelled = false;
    sampleImageContrastTone(src).then((resolved) => {
      if (!cancelled) setTone(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [src]);

  return tone;
}
