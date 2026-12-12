export interface ParsedKeybind {
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  meta: boolean;
  key: string;
}

const CODE_TO_KEY: Record<string, string> = {
  Quote: "'",
  Backquote: '`',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Semicolon: ';',
  BracketLeft: '[',
  BracketRight: ']',
  Minus: '-',
  Equal: '=',
  Space: 'SPACE',
};

const MODIFIER_KEYS = new Set(['shift', 'control', 'ctrl', 'alt', 'meta', 'os', 'command']);

function normalizeKeyToken(rawKey: string, code?: string): string {
  if (code && CODE_TO_KEY[code]) {
    return CODE_TO_KEY[code];
  }
  const upper = String(rawKey || '').trim().toUpperCase();
  if (upper === ' ' || upper === 'SPACEBAR') return 'SPACE';
  if (upper === '"') return "'";
  if (upper === '~') return '`';
  if (upper.startsWith('KEY') && upper.length === 4) return upper.slice(3);
  if (upper.startsWith('DIGIT') && upper.length === 6) return upper.slice(5);
  return upper;
}

export function parseKeybind(combo?: string | null): ParsedKeybind | null {
  if (!combo || typeof combo !== 'string') return null;
  const parts = combo
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;

  let ctrl = false;
  let shift = false;
  let alt = false;
  let meta = false;
  let key = '';

  for (const part of parts) {
    const lower = part.toLowerCase();
    if (lower === 'ctrl' || lower === 'control') ctrl = true;
    else if (lower === 'shift') shift = true;
    else if (lower === 'alt' || lower === 'option') alt = true;
    else if (lower === 'meta' || lower === 'cmd' || lower === 'win') meta = true;
    else key = normalizeKeyToken(part);
  }

  if (!key) return null;
  return { ctrl, shift, alt, meta, key };
}

export function matchesKeybindEvent(e: KeyboardEvent, combo?: string | null): boolean {
  const parsed = parseKeybind(combo);
  if (!parsed) return false;
  if (
    Boolean(e.ctrlKey) !== parsed.ctrl ||
    Boolean(e.shiftKey) !== parsed.shift ||
    Boolean(e.altKey) !== parsed.alt ||
    Boolean(e.metaKey) !== parsed.meta
  ) {
    return false;
  }
  const eventKey = normalizeKeyToken(e.key, e.code);
  const rawUpper = String(e.key || '').trim().toUpperCase();
  return eventKey === parsed.key || rawUpper === parsed.key;
}

export function formatKeyboardEventToKeybind(
  e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>,
): string | null {
  const rawLower = String(e.key || '').toLowerCase();
  if (MODIFIER_KEYS.has(rawLower)) {
    return null;
  }
  const mainKey = normalizeKeyToken(e.key, e.code);
  if (!mainKey) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push('CTRL');
  if (e.altKey) parts.push('ALT');
  if (e.shiftKey) parts.push('SHIFT');
  if (e.metaKey) parts.push('META');
  parts.push(mainKey);
  return parts.join(' + ');
}
