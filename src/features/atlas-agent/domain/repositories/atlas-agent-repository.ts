import type { AiMessage, AiSession } from '@/shared/contracts/atlas-agent/index';

export interface AtlasAgentRepository {
  getSessions: () => Promise<AiSession[]>;
  createSession: (title?: string) => Promise<AiSession>;
  updateSessionTitle: (sessionId: string, newTitle: string) => Promise<AiSession | null>;
  updateSessionMessages: (sessionId: string, messages: AiMessage[]) => Promise<void>;
  clearSessionMessages: (sessionId: string) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  togglePinSession: (sessionId: string) => Promise<boolean>;
}
