const ATLAS_VOICE_STORAGE_KEY = 'anticeil_atlas_voice_id';

function readAtlasVoicePreference(): string | null {
  try {
    const value = localStorage.getItem(ATLAS_VOICE_STORAGE_KEY);
    return value && value.trim() !== '' ? value : null;
  } catch {
    return null;
  }
}

function writeAtlasVoicePreference(voiceId: string): void {
  try {
    localStorage.setItem(ATLAS_VOICE_STORAGE_KEY, voiceId);
  } catch {}
}

export const atlasVoicePreference = {
  read: readAtlasVoicePreference,
  write: writeAtlasVoicePreference,
};
