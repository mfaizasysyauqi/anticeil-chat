import { DEFAULT_DUB_PREFS, type AtlasDubPreferences } from '../entities/atlas-voice.entities';

export function mergeDubPreferences({
  existing,
  patch,
}: {
  existing?: AtlasDubPreferences | null;
  patch: Partial<AtlasDubPreferences>;
}): AtlasDubPreferences {
  return {
    ...DEFAULT_DUB_PREFS,
    ...(existing || {}),
    ...(typeof patch.sourceLang === 'string' && patch.sourceLang ? { sourceLang: patch.sourceLang } : {}),
    ...(typeof patch.targetLang === 'string' && patch.targetLang ? { targetLang: patch.targetLang } : {}),
    ...(typeof patch.autoDubEnabled === 'boolean' ? { autoDubEnabled: patch.autoDubEnabled } : {}),
    ...(typeof patch.autoVadEnabled === 'boolean' ? { autoVadEnabled: patch.autoVadEnabled } : {}),
    ...(typeof patch.broadcastToCall === 'boolean' ? { broadcastToCall: patch.broadcastToCall } : {}),
    ...(typeof patch.listenToPeers === 'boolean' ? { listenToPeers: patch.listenToPeers } : {}),
    ...(patch.ttsEngine === 'browser' || patch.ttsEngine === 'openai' || patch.ttsEngine === 'elevenlabs'
      ? { ttsEngine: patch.ttsEngine }
      : {}),
    ...(typeof patch.elevenLabsKey === 'string' ? { elevenLabsKey: patch.elevenLabsKey.trim() } : {}),
  };
}
