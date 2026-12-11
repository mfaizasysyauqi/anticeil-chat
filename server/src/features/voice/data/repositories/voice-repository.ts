import type { VoiceRepository } from '../../domain/repositories/voice-repository';
import { synthesizeTtsAudio } from './atlas-voice.ai.tts';
import {
  insertDubEntry,
  insertInterviewEntry,
  listDubEntries,
  listInterviewEntries,
  removeDubEntry,
  removeInterviewEntry,
} from './atlas-voice.data';

export const voiceRepository: VoiceRepository = {
  listDubEntries,
  insertDubEntry,
  removeDubEntry,
  listInterviewEntries,
  insertInterviewEntry,
  removeInterviewEntry,
  synthesizeTtsAudio,
};
