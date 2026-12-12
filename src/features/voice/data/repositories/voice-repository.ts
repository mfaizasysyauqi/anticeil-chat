import { atlasVoiceApi } from '@/shared/api/voice/atlas-voice-api';
import { createSpeechEngineAdapter } from '@/shared/api/voice/speech-adapter';
import type { VoiceRepository } from '@/shared/contracts/voice/voice-repository';

export const voiceRepository: VoiceRepository = {
  getCapabilities: () => atlasVoiceApi.getCapabilities(),
  transcribeAudio: (payload) => atlasVoiceApi.transcribeAudio(payload),
  synthesizeSpeech: (payload) => atlasVoiceApi.synthesizeSpeech(payload),
  getDubState: (channelId) => atlasVoiceApi.getDubState(channelId),
  saveDubPreferences: (prefs) => atlasVoiceApi.saveDubPreferences(prefs),
  translateAndDub: (payload) => atlasVoiceApi.translateAndDub(payload),
  deleteDubEntry: (id) => atlasVoiceApi.deleteDubEntry(id),
  clearDubHistory: (channelId) => atlasVoiceApi.clearDubHistory(channelId),
  getInterviewState: (channelId) => atlasVoiceApi.getInterviewState(channelId),
  saveInterviewContext: (ctx) => atlasVoiceApi.saveInterviewContext(ctx),
  generateInterviewAnswer: (payload) => atlasVoiceApi.generateInterviewAnswer(payload),
  deleteInterviewEntry: (id) => atlasVoiceApi.deleteInterviewEntry(id),
  clearInterviewHistory: (channelId) => atlasVoiceApi.clearInterviewHistory(channelId),
  createSpeechEngineAdapter: () => createSpeechEngineAdapter(),
};


