import { copilotApi } from '@/shared/api/copilot/copilot-api';
import type { CopilotRepository } from '@/shared/contracts/copilot/copilot-repository';

export const copilotRepository: CopilotRepository = {
  getState: (deviceHash) => copilotApi.getState(deviceHash),
  parseCv: (payload) => copilotApi.parseCv(payload),
  updateCv: (payload) => copilotApi.updateCv(payload),
  startSession: (payload) => copilotApi.startSession(payload),
  heartbeat: (sessionId, payload) => copilotApi.heartbeat(sessionId, payload),
  endSession: (sessionId) => copilotApi.endSession(sessionId),
  warmupTurn: (payload) => copilotApi.warmupTurn(payload),
  turnInterviewer: (payload) => copilotApi.turnInterviewer(payload),
  turnApplicant: (payload) => copilotApi.turnApplicant(payload),
  cloneVoice: (payload) => copilotApi.cloneVoice(payload),
  deleteClonedVoice: (voiceId) => copilotApi.deleteClonedVoice(voiceId),
  topupCheckout: (payload) => copilotApi.topupCheckout(payload),
  topupVerify: (payload) => copilotApi.topupVerify(payload),
};
