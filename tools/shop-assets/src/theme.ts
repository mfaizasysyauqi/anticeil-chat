export const palette = {
  fur: '#A9714B',
  furLight: '#C98F62',
  furDark: '#7C4F33',
  muzzle: '#EBCBA7',
  nose: '#4A2E1D',
  blush: '#F2A7A0',
  ink: '#3B2416',
  orange: '#F59E0B',
  orangeLight: '#FCD34D',
  orangeDeep: '#EA580C',
  leaf: '#5BB98C',
  leafDark: '#2F855A',
  water: '#7DE3E0',
  waterDeep: '#2BB3C0',
  waterLight: '#D9FBFA',
  cream: '#FFF6E9',
  night: '#0F2E35',
} as const;

export function bob({ frame, amplitude = 6, period = 45, phase = 0 }: BobOptions): number {
  return Math.sin((2 * Math.PI * frame) / period + phase) * amplitude;
}

export function blinkScale({ frame, every = 48, duration = 6, offset = 0 }: BlinkOptions): number {
  const local = (((frame + offset) % every) + every) % every;
  if (local > duration) return 1;
  const half = duration / 2;
  return local <= half ? 1 - (local / half) * 0.92 : 0.08 + ((local - half) / half) * 0.92;
}

export function loopProgress({ frame, period = 90, offset = 0 }: LoopProgressOptions): number {
  return ((((frame + offset) % period) + period) % period) / period;
}

export interface BobOptions {
  frame: number;
  amplitude?: number;
  period?: number;
  phase?: number;
}

export interface BlinkOptions {
  frame: number;
  every?: number;
  duration?: number;
  offset?: number;
}

export interface LoopProgressOptions {
  frame: number;
  period?: number;
  offset?: number;
}
