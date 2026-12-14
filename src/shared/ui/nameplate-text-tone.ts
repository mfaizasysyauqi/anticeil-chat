import { useEffect, useState } from 'react';
import { NAMEPLATES_LIST } from '@/shared/contracts/profile/nameplates';
import { getContrastRatio, parseHexRgb } from '@/shared/utils/display-name-styles';

const WHITE_INK: [number, number, number] = [255, 255, 255];
const DARK_INK: [number, number, number] = [17, 18, 20];
const SAMPLED_TONE_CACHE = new Map<string, NameplateTextTone>();

export function useNameplateTextTone({
  nameplateId,
  imageUrl,
}: {
  nameplateId?: string | null;
  imageUrl?: string | null;
}): NameplateTextTone {
  const [sampledTone, setSampledTone] = useState<NameplateTextTone | null>(() =>
    imageUrl ? SAMPLED_TONE_CACHE.get(imageUrl) ?? null : null,
  );

  useEffect(() => {
    if (!imageUrl) {
      setSampledTone(null);
      return;
    }
    const cached = SAMPLED_TONE_CACHE.get(imageUrl);
    if (cached) {
      setSampledTone(cached);
      return;
    }
    let cancelled = false;
    sampleNameplateImageTone(imageUrl).then((tone) => {
      if (cancelled || !tone) return;
      SAMPLED_TONE_CACHE.set(imageUrl, tone);
      setSampledTone(tone);
    });
    return () => {
      cancelled = true;
    };
  }, [imageUrl]);

  return sampledTone ?? getDeclaredNameplateTextTone(nameplateId);
}

export function getDeclaredNameplateTextTone(nameplateId?: string | null): NameplateTextTone {
  const backgroundClass = NAMEPLATES_LIST.find((item) => item.id === nameplateId)?.backgroundClass;
  const hex = backgroundClass?.match(/bg-\[(#[0-9a-fA-F]{3,8})\]/)?.[1];
  const rgb = parseHexRgb(hex);
  return rgb ? getTextToneForRgb(rgb) : 'light';
}

export function getNameplateTextClassName(tone: NameplateTextTone): string {
  return tone === 'dark'
    ? 'text-neutral-950 drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]'
    : 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]';
}

function getTextToneForRgb(rgb: [number, number, number]): NameplateTextTone {
  return getContrastRatio(rgb, DARK_INK) > getContrastRatio(rgb, WHITE_INK) ? 'dark' : 'light';
}

function sampleNameplateImageTone(url: string): Promise<NameplateTextTone | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const image = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      image.crossOrigin = 'anonymous';
    }
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 8;
        const context = canvas.getContext('2d');
        if (!context) {
          resolve(null);
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        let red = 0;
        let green = 0;
        let blue = 0;
        let weight = 0;
        for (let index = 0; index < data.length; index += 4) {
          const alpha = data[index + 3] / 255;
          if (alpha <= 0) continue;
          red += data[index] * alpha;
          green += data[index + 1] * alpha;
          blue += data[index + 2] * alpha;
          weight += alpha;
        }
        resolve(weight > 0 ? getTextToneForRgb([red / weight, green / weight, blue / weight]) : null);
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

export type NameplateTextTone = 'light' | 'dark';
