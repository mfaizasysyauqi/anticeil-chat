import { CloudLiveAdapter } from '@/shared/api/voice/speech-adapter-cloud';

export type {
  CopilotPlatform,
  TauriAudioDeviceInfo,
  CopilotWsCallbacks,
  SpeechEngineAdapter,
} from './speech-adapter-types';
export {
  isTauriRuntime,
  hasWebSpeechRecognition,
  getBrowserFingerprintHash,
} from './speech-adapter-utils';
export { WebSpeechAdapter } from './speech-adapter-web';
export { TauriDesktopAdapter } from './speech-adapter-tauri';
export { CloudLiveAdapter } from '@/shared/api/voice/speech-adapter-cloud';

export function createSpeechEngineAdapter(): CloudLiveAdapter {
  return new CloudLiveAdapter();
}
