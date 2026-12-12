import { atlasAgentApi } from '@/shared/api/atlas-agent/datasources/atlas-agent-api';
import type { AtlasAgentRepository } from '../../domain/repositories/atlas-agent-repository';

export const atlasAgentRepository: AtlasAgentRepository = {
  getSessions: () => atlasAgentApi.getSessions(),
  createSession: (title) => atlasAgentApi.createSession(title),
  updateSessionTitle: (sessionId, newTitle) =>
    atlasAgentApi.updateSessionTitle(sessionId, newTitle),
  updateSessionMessages: (sessionId, messages) =>
    atlasAgentApi.updateSessionMessages(sessionId, messages),
  clearSessionMessages: (sessionId) => atlasAgentApi.clearSessionMessages(sessionId),
  deleteSession: (sessionId) => atlasAgentApi.deleteSession(sessionId),
  togglePinSession: (sessionId) => atlasAgentApi.togglePinSession(sessionId),
};
