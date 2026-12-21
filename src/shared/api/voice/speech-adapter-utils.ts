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
  const stored = localStorage.getItem('anticeil_interview_copilot_device_hash');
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
  localStorage.setItem('anticeil_interview_copilot_device_hash', hex);
  return hex;
}
