import { useMutation } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { copilotApi } from '@/shared/api/copilot/copilot-api';
import { ttsByok } from '@/shared/api/voice/tts-byok';
import { voicePreviewCache } from '@/shared/utils/atlas/voice-preview-cache';

const inFlight = new Map<string, Promise<string | null>>();

function sampleTextFor(lang: string): string {
  return lang.startsWith('en')
    ? 'Hello, this is a preview of my Atlas voice.'
    : 'Halo, ini adalah pratinjau suara Atlas.';
}

async function requestKokoroPreview(
  voiceId: string,
  lang: string,
  turnApplicant: (payload: Parameters<typeof copilotApi.turnApplicant>[0]) => Promise<
    Awaited<ReturnType<typeof copilotApi.turnApplicant>>
  >,
): Promise<string | null> {
  const res = await turnApplicant({
    text: sampleTextFor(lang),
    sourceLang: lang,
    targetLang: lang,
    voiceId,
    dubEnabled: true,
  });
  if (!res.audioBase64) return null;

  const dataUrl = `data:${res.audioMimeType || 'audio/wav'};base64,${res.audioBase64}`;
  await voicePreviewCache.write(voiceId, lang, dataUrl);
  return dataUrl;
}

async function requestByokPreview(lang: string): Promise<string | null> {
  const config = ttsByok.read();
  const result = await ttsByok.synthesize(sampleTextFor(lang), { config });
  if (!result) return null;

  await voicePreviewCache.write(ttsByok.previewIdentity(config), lang, result.dataUrl);
  return result.dataUrl;
}

function ensureVoicePreview(
  voiceId: string,
  lang: string,
  turnApplicant: (payload: Parameters<typeof copilotApi.turnApplicant>[0]) => Promise<
    Awaited<ReturnType<typeof copilotApi.turnApplicant>>
  >,
): Promise<string | null> {
  const isByok = voiceId === ttsByok.VOICE_ID;
  if (isByok && !ttsByok.isConfigured()) return Promise.resolve(null);

  const cacheId = isByok ? ttsByok.previewIdentity() : voiceId;
  const key = voicePreviewCache.key(cacheId, lang);
  const pending = inFlight.get(key);
  if (pending) return pending;

  const task = voicePreviewCache
    .read(cacheId, lang)
    .then(
      (cached) =>
        cached ?? (isByok ? requestByokPreview(lang) : requestKokoroPreview(voiceId, lang, turnApplicant)),
    )
    .finally(() => inFlight.delete(key));

  inFlight.set(key, task);
  return task;
}

export function useAtlasVoicePreview() {
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());

  const { mutateAsync: turnApplicantAsync } = useMutation({
    mutationFn: (payload: Parameters<typeof copilotApi.turnApplicant>[0]) =>
      copilotApi.turnApplicant(payload),
  });

  const turnApplicantRef = useRef(turnApplicantAsync);
  turnApplicantRef.current = turnApplicantAsync;

  const ensureVoicePreviewCb = useCallback((voiceId: string, lang: string) => {
    return ensureVoicePreview(voiceId, lang, (payload) => turnApplicantRef.current(payload));
  }, []);

  const prefetchVoicePreviews = useCallback(
    (voices: Array<{ id: string; language?: string; unlocked?: boolean; provider?: string }>) => {
      voices.forEach((voice) => {
        if (voice.unlocked === false) return;
        if (voice.provider && voice.provider !== 'kokoro_preset') return;
        const lang = voice.language || 'id';
        queueRef.current = queueRef.current
          .then(() => ensureVoicePreviewCb(voice.id, lang))
          .catch(() => null);
      });
    },
    [ensureVoicePreviewCb],
  );

  return { ensureVoicePreview: ensureVoicePreviewCb, prefetchVoicePreviews };
}
