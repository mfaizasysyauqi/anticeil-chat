import type { CSSProperties } from 'react';

export const SUBTITLE_STYLES = [
  { value: 'clean', hint: 'Bersih' },
  { value: 'bold', hint: 'Tebal' },
  { value: 'minimal', hint: 'Minimal' },
  { value: 'pop', hint: 'Pop' },
  { value: 'box', hint: 'Kotak' },
  { value: 'neon', hint: 'Neon' },
  { value: 'outline', hint: 'Garis Luar' },
  { value: 'highlight', hint: 'Sorot' },
  { value: 'shadow', hint: 'Bayangan' },
  { value: 'serif', hint: 'Serif' },
  { value: 'glow', hint: 'Cahaya' },
  { value: 'caps', hint: 'Kapital' },
  { value: 'soft', hint: 'Lembut' },
  { value: 'cinema', hint: 'Sinema' },
] as const;

export const STYLE_PREVIEWS: Record<string, { className: string; style?: CSSProperties }> = {
  clean: {
    className: 'text-sm font-medium text-white',
    style: { textShadow: '0 1px 2px rgba(0,0,0,0.85)' },
  },
  bold: {
    className: 'text-base font-extrabold text-yellow-300',
    style: {
      textShadow:
        '1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 0 2px 4px rgba(0,0,0,0.6)',
    },
  },
  minimal: { className: 'text-xs font-normal text-white' },
  pop: {
    className: 'text-lg font-black text-yellow-300',
    style: {
      textShadow:
        '2px 2px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 0 3px 6px rgba(0,0,0,0.7)',
    },
  },
  box: {
    className: 'rounded bg-black/75 px-2 py-0.5 text-sm font-bold text-white',
  },
  neon: {
    className: 'text-base font-bold text-white',
    style: { textShadow: '0 0 6px #22d3ee, 0 0 12px #22d3ee, 0 0 20px rgba(34,211,238,0.7)' },
  },
  outline: {
    className: 'text-base font-bold text-white',
    style: {
      textShadow:
        '1px 1px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000',
    },
  },
  highlight: {
    className: 'rounded-sm bg-yellow-300 px-1.5 py-0.5 text-sm font-bold text-black',
  },
  shadow: {
    className: 'text-base font-medium text-white',
    style: { textShadow: '0 3px 8px rgba(0,0,0,0.95), 0 1px 2px rgba(0,0,0,0.9)' },
  },
  serif: {
    className: 'font-serif text-base text-white',
    style: { textShadow: '0 1px 3px rgba(0,0,0,0.85)' },
  },
  glow: {
    className: 'text-base font-bold text-white',
    style: { textShadow: '0 0 8px #f0f, 0 0 16px #f0f' },
  },
  caps: {
    className: 'text-sm font-bold uppercase tracking-widest text-white',
    style: { textShadow: '1px 1px 0 #000, -1px -1px 0 #000' },
  },
  soft: {
    className: 'rounded-md bg-black/50 px-2 py-1 text-sm text-white',
  },
  cinema: {
    className: 'font-serif text-base italic text-amber-100',
    style: { textShadow: '0 1px 4px rgba(0,0,0,0.9)' },
  },
};

export const ACTIVE_WORD_COLORS: Record<string, string> = {
  highlight: '#dc2626',
  soft: '#facc15',
};

export const SUBTITLE_FONTS = [
  'Inter',
  'Arial',
  'Helvetica',
  'Verdana',
  'Tahoma',
  'Trebuchet MS',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Impact',
  'Poppins',
  'Montserrat',
  'Roboto',
] as const;

export const SAMPLE_WORDS = ['Contoh', 'subtitle', 'ini', 'tampil', 'rapi'];

export function getStylePreview(style: string) {
  return STYLE_PREVIEWS[style] || STYLE_PREVIEWS.clean;
}

export function getActiveWordColor(style: string): string {
  return ACTIVE_WORD_COLORS[style] || '#facc15';
}
