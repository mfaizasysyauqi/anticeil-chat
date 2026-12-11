import { env } from '../../../../core/config/env';
import { recordCopilotApiSpendUsd } from './copilot-entitlement.service';
import { KOKORO_TO_OPENAI_VOICE_MAP, resolveVoicePlaybackParams } from './copilot-ai.shared';

export async function synthesizeKokoroSpeech(params: {
  text: string;
  embeddingRef?: string;
}): Promise<{
  audioBase64?: string;
  audioMimeType?: string;
  ttsProvider: 'kokoro_82m' | 'openai_tts' | 'browser_fallback';
  fallbackToBrowser: boolean;
}> {
  const cleanText = String(params.text || '').trim();
  if (!cleanText) {
    return { ttsProvider: 'browser_fallback', fallbackToBrowser: true };
  }
  const { voiceRef, speed } = resolveVoicePlaybackParams(params.embeddingRef);

  const kokoroUrl = env.ai.kokoroTtsUrl();
  if (kokoroUrl) {
    try {
      const endpoint = kokoroUrl.endsWith('/audio/speech') ? kokoroUrl : `${kokoroUrl}/v1/audio/speech`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(env.ai.huggingfaceToken() ? { Authorization: `Bearer ${env.ai.huggingfaceToken()}` } : {}),
        },
        body: JSON.stringify({
          model: 'kokoro',
          input: cleanText,
          voice: voiceRef,
          response_format: 'mp3',
          speed,
        }),
      });
      if (res.ok) {
        const arr = Buffer.from(await res.arrayBuffer());
        if (arr.length > 100) {
          return {
            audioBase64: arr.toString('base64'),
            audioMimeType: res.headers.get('content-type') || 'audio/mpeg',
            ttsProvider: 'kokoro_82m',
            fallbackToBrowser: false,
          };
        }
      }
    } catch {}
  }

  const hfToken = env.ai.huggingfaceToken();
  if (hfToken) {
    try {
      const res = await fetch('https://router.huggingface.co/hf-inference/models/hexgrad/Kokoro-82M', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${hfToken}`,
        },
        body: JSON.stringify({ inputs: cleanText, parameters: { voice: voiceRef } }),
      });
      if (res.ok) {
        const arr = Buffer.from(await res.arrayBuffer());
        if (arr.length > 100) {
          void recordCopilotApiSpendUsd(0.0001);
          return {
            audioBase64: arr.toString('base64'),
            audioMimeType: res.headers.get('content-type') || 'audio/flac',
            ttsProvider: 'kokoro_82m',
            fallbackToBrowser: false,
          };
        }
      }
    } catch {}
  }

  const openaiKey = env.ai.openaiApiKey();
  if (openaiKey) {
    try {
      const voice = KOKORO_TO_OPENAI_VOICE_MAP[voiceRef] || 'nova';
      const res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'tts-1',
          input: cleanText,
          voice,
          response_format: 'mp3',
        }),
      });
      if (res.ok) {
        const arr = Buffer.from(await res.arrayBuffer());
        void recordCopilotApiSpendUsd(0.0012);
        return {
          audioBase64: arr.toString('base64'),
          audioMimeType: 'audio/mpeg',
          ttsProvider: 'openai_tts',
          fallbackToBrowser: false,
        };
      }
    } catch {}
  }

  return {
    ttsProvider: 'browser_fallback',
    fallbackToBrowser: true,
  };
}
