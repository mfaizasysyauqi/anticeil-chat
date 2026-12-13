export type TtsEngine = 'browser';

let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;

export function stopTtsPlayback(): void {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.src = '';
    } catch {}
    activeAudioElement = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
}

async function playAudioBlob(blob: Blob): Promise<void> {
  stopTtsPlayback();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  activeAudioElement = audio;
  activeAudioUrl = url;
  audio.onended = () => {
    if (activeAudioUrl === url) {
      URL.revokeObjectURL(url);
      activeAudioUrl = null;
      activeAudioElement = null;
    }
  };
  await audio.play();
}

export async function playAudioBase64(base64: string, mimeType: string = 'audio/mpeg'): Promise<void> {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  const binStr = atob(clean);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  await playAudioBlob(new Blob([bytes], { type: mimeType }));
}

async function getSpeechVoicesAsync(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !window.speechSynthesis) return [];
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return existing;

  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', done);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', done);
    setTimeout(done, 350);
  });
}

function splitSpeechChunks(text: string, maxLen = 190): string[] {
  if (text.length <= maxLen) return [text];
  const sentences = text.split(/(?<=[.!?。！？])\s+/);
  const chunks: string[] = [];
  let buf = '';
  for (const s of sentences) {
    if (buf && (buf.length + 1 + s.length) > maxLen) {
      chunks.push(buf.trim());
      buf = s;
    } else {
      buf = buf ? `${buf} ${s}` : s;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.length > 0 ? chunks : [text];
}

export async function speakWithTtsEngine({
  text,
  bcp47Lang,
}: {
  text: string;
  bcp47Lang: string;
}): Promise<void> {
  const clean = text.trim();
  if (!clean) return;

  stopTtsPlayback();

  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  const voices = await getSpeechVoicesAsync();
  const langPrefix = bcp47Lang.split('-')[0].toLowerCase();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === bcp47Lang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));

  for (const chunk of splitSpeechChunks(clean)) {
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = bcp47Lang;
    utterance.rate = 1.02;
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }
    window.speechSynthesis.speak(utterance);
  }
}
