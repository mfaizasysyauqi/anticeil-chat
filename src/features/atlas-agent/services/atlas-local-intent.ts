import type { AiSystemContext } from '@/features/atlas-agent/domain/entities/index';
import { buildAppsIntent } from './atlas-local-intent-apps';
import { buildArtifactIntent } from './atlas-local-intent-artifacts';
import { buildMessagingIntent } from './atlas-local-intent-messaging';
import type { LocalIntentResult } from './atlas-local-intent-types';

export function parseIntentLocally(
  userPrompt: string,
  context: AiSystemContext,
): LocalIntentResult {
  const prompt = userPrompt.toLowerCase().trim();
  return (
    buildArtifactIntent(prompt) ??
    buildAppsIntent(prompt) ??
    buildMessagingIntent(prompt, context) ??
    buildFallbackReply(context)
  );
}

function buildFallbackReply(context: AiSystemContext): LocalIntentResult {
  return {
    replyText: `Halo! Saya adalah **Anticeil AI Command Center**. Anda dapat meminta saya untuk:
1. 🚀 **Membuka aplikasi**: *"Buka Jamspace Whiteboard"*, *"Nonton YouTube Watch Together"*, atau *"Main catur"*.
2. 💬 **Kirim pesan ke channel**: *"Kirim pesan ke #general di colony ${context.colonies[0]?.name || 'as'}: Halo semua!"*
3. ✉️ **Balas Direct Message**: *"Kirim DM ke ${context.friends[0]?.name || 'teman'}: Aku lagi di jalan ya"*.

Apa yang ingin Anda lakukan sekarang?`,
    toolCalls: [],
  };
}
