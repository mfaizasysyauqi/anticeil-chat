import { env } from '../../../../core/config/env';
import { recordCopilotApiSpendUsd } from './copilot-entitlement.service';
import { CopilotSttResult, OMNIROUTE_STT_MODEL } from './copilot-ai.shared';
import { sanitizeGroqLang } from '../../domain/usecases/sanitize-groq-lang';

export async function transcribeCopilotAudio(params: {
  audioBase64: string;
  mimeType?: string;
  fileName?: string;
  language?: string;
}): Promise<CopilotSttResult> {
  const startedAt = Date.now();
  const base64Clean = String(params.audioBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
  if (!base64Clean) {
    return { text: '', provider: 'unavailable', error: 'EMPTY_AUDIO', latencyMs: 0 };
  }

  const audioBuffer = Buffer.from(base64Clean, 'base64');
  if (audioBuffer.length < 300) {
    return { text: '', provider: 'unavailable', error: 'AUDIO_TOO_SHORT', latencyMs: Date.now() - startedAt };
  }

  const mimeType = params.mimeType || 'audio/webm';
  const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('wav') ? 'wav' : 'webm';
  const fileName = params.fileName || `segment.${ext}`;
  const lang = sanitizeGroqLang(params.language);

  const apiKey = env.ai.omnirouteApiKey();
  if (!apiKey) {
    return { text: '', provider: 'unavailable', error: 'AI_NOT_CONFIGURED', latencyMs: Date.now() - startedAt };
  }

  const form = new FormData();
  form.append('file', new Blob([audioBuffer], { type: mimeType }), fileName);
  form.append('model', OMNIROUTE_STT_MODEL);
  form.append('temperature', '0');
  if (lang) form.append('language', lang);

  try {
    const res = await fetch(`${env.ai.omnirouteBaseUrl()}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
    if (!res.ok) {
      return { text: '', provider: 'unavailable', error: `HTTP_${res.status}`, latencyMs: Date.now() - startedAt };
    }
    const data = (await res.json()) as any;
    void recordCopilotApiSpendUsd(0.00025);
    return {
      text: String(data?.text || '').trim(),
      provider: 'omniroute_whisper',
      latencyMs: Date.now() - startedAt,
    };
  } catch {
    return { text: '', provider: 'unavailable', error: 'UPSTREAM_UNREACHABLE', latencyMs: Date.now() - startedAt };
  }
}
