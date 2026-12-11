import { useEffect, useMemo, useState } from 'react';
import type { AiArtifact, AiMessage } from '@/features/atlas-agent/domain/entities/index';
import { parseArtifactsFromMessage } from '@/features/atlas-agent/utils/artifact-parser';

export function useLatestArtifact({
  messages,
  activeSessionId,
}: {
  messages: AiMessage[];
  activeSessionId: string | null;
}) {
  const latestArtifact = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.artifacts && msg.artifacts.length > 0) {
        return msg.artifacts[msg.artifacts.length - 1];
      }
      const { artifacts } = parseArtifactsFromMessage(msg.content);
      if (artifacts.length > 0) {
        return artifacts[artifacts.length - 1];
      }
    }
    return null;
  }, [messages]);

  const [activeArtifact, setActiveArtifact] = useState<AiArtifact | null>(null);

  useEffect(() => {
    if (latestArtifact) {
      setActiveArtifact(latestArtifact);
    }
  }, [activeSessionId, latestArtifact]);

  return { latestArtifact, activeArtifact, setActiveArtifact };
}
