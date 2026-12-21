import { atlasVoiceApi } from '@/shared/api/voice/atlas-voice-api';

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Gagal membaca buffer audio rekaman.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Transkripsi lewat backend: whisper.cpp lokal (whisper-small) lebih dulu,
 * lalu provider server sebagai cadangan. Tidak ada BYOK di jalur ini.
 */
export async function transcribeAudioWithActiveProvider(
  audioBlob: Blob,
  language: string = 'id',
): Promise<string> {
  const audioBase64 = await blobToBase64(audioBlob);

  const res = await atlasVoiceApi.transcribeAudio({
    audioBase64,
    mimeType: audioBlob.type || 'audio/webm',
    language,
  });

  return String(res?.text || '').trim();
}

export async function transcribeAudioWithGroqWhisper(
  audioBlob: Blob,
  language: string = 'id',
): Promise<string> {
  return transcribeAudioWithActiveProvider(audioBlob, language);
}
