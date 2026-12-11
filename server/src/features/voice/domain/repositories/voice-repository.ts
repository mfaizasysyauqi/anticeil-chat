import type { AtlasDubEntry, AtlasInterviewEntry } from '../entities/atlas-voice.entities';

export interface VoiceRepository {
  listDubEntries(userId: string, channelId?: string): Promise<AtlasDubEntry[]>;
  insertDubEntry(entry: AtlasDubEntry): Promise<void>;
  removeDubEntry(userId: string, id?: string, channelId?: string): Promise<void>;
  listInterviewEntries(userId: string, channelId?: string): Promise<AtlasInterviewEntry[]>;
  insertInterviewEntry(entry: AtlasInterviewEntry): Promise<void>;
  removeInterviewEntry(userId: string, id?: string, channelId?: string): Promise<void>;
  synthesizeTtsAudio(params: {
    text: string;
    engine: string;
    apiKey?: string;
    elevenLabsKey?: string;
    voiceId?: string;
  }): Promise<{ audioBase64: string; mimeType: string }>;
}
