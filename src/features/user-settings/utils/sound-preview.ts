import { DEFAULT_MORE_SOUNDS_STATE } from '@/features/user-settings/data/datasources/user-settings-api';

const VOICE_SETTINGS_KEY = 'anticeil_voice_settings_v1';
const USER_SETTINGS_KEY = 'anticeil_user_settings';

let sharedAudioCtx: AudioContext | null = null;
let globalDeafened = false;

export function setGlobalDeafenedState(deafened: boolean): void {
  globalDeafened = Boolean(deafened);
  if (typeof window !== 'undefined') {
    (window as any).__anticeilDeafened = globalDeafened;
    window.dispatchEvent(
      new CustomEvent('anticeil_deafen_changed', { detail: { isDeafened: globalDeafened } }),
    );
  }
}

export function isGlobalDeafenedState(): boolean {
  if (typeof window !== 'undefined' && typeof (window as any).__anticeilDeafened === 'boolean') {
    return (window as any).__anticeilDeafened;
  }
  return globalDeafened;
}

function readLocalVoiceConfig(): Record<string, any> {
  if (typeof window === 'undefined') return {};
  try {
    const rawVoice = localStorage.getItem(VOICE_SETTINGS_KEY);
    const rawUser = localStorage.getItem(USER_SETTINGS_KEY);
    const parsedVoice = rawVoice ? JSON.parse(rawVoice) : {};
    const parsedUser = rawUser ? JSON.parse(rawUser) : {};
    return {
      ...(parsedUser?.voiceVideo || {}),
      ...parsedVoice,
      __notifications: parsedUser?.notifications || {},
    };
  } catch {
    return {};
  }
}

async function getReadyAudioContext(outputDeviceId?: string): Promise<AudioContext | null> {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    await sharedAudioCtx.resume().catch(() => {});
  }
  const targetSink =
    outputDeviceId && outputDeviceId !== 'default' && !outputDeviceId.startsWith('hw-')
      ? outputDeviceId
      : '';
  if (typeof (sharedAudioCtx as any).setSinkId === 'function') {
    try {
      await (sharedAudioCtx as any).setSinkId(targetSink);
    } catch {}
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, now);
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(Math.max(0.001, peakGain), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Play synthesized preview sound or soundboard effect using shared AudioContext,
 * respecting selected audio output device and user volume scaling.
 */
export async function playPreviewSound(
  type: string,
  options?: { isSoundboard?: boolean; url?: string | null; volumeOverride?: number },
): Promise<void> {
  try {
    const cfg = readLocalVoiceConfig();
    if (!options?.isSoundboard && cfg.__notifications?.disableAllSounds) {
      return;
    }

    const outVol = typeof cfg.outputVolume === 'number' ? cfg.outputVolume / 100 : 1;
    const sbVol =
      options?.isSoundboard ||
      ['quack', 'airhorn', 'badum', 'golfclap', 'tada', 'bonk', 'applause', 'cricket', 'chime'].includes(type)
        ? (typeof cfg.soundboardVolume === 'number' ? cfg.soundboardVolume / 100 : 1)
        : 1;
    const scale =
      typeof options?.volumeOverride === 'number'
        ? Math.max(0, Math.min(1, options.volumeOverride * outVol * sbVol))
        : Math.max(0, Math.min(1, outVol * sbVol));

    if (scale <= 0.005) return;

    // Play uploaded external audio asset if URL is provided (custom Colony soundboard)
    if (options?.url && typeof Audio !== 'undefined') {
      const audio = new Audio(options.url);
      audio.volume = scale;
      if (
        typeof (audio as any).setSinkId === 'function' &&
        cfg.outputDeviceId &&
        cfg.outputDeviceId !== 'default' &&
        !String(cfg.outputDeviceId).startsWith('hw-')
      ) {
        try {
          await (audio as any).setSinkId(cfg.outputDeviceId);
        } catch {}
      }
      await audio.play();
      return;
    }

    const ctx = await getReadyAudioContext(cfg.outputDeviceId);
    if (!ctx) return;

    switch (type) {
      case 'ring':
      case 'ringingOutgoing':
        scheduleTone(ctx, 'sine', 440, 880, 0, 0.25, 0.14 * scale);
        scheduleTone(ctx, 'sine', 520, 880, 0.3, 0.25, 0.12 * scale);
        break;
      case 'deafen':
        scheduleTone(ctx, 'sine', 520, 240, 0, 0.22, 0.18 * scale);
        break;
      case 'undeafen':
        scheduleTone(ctx, 'sine', 240, 520, 0, 0.22, 0.18 * scale);
        break;
      case 'mute':
        scheduleTone(ctx, 'triangle', 420, 290, 0, 0.14, 0.16 * scale);
        break;
      case 'unmute':
        scheduleTone(ctx, 'triangle', 310, 460, 0, 0.14, 0.16 * scale);
        break;
      case 'cameraOn':
        scheduleTone(ctx, 'sine', 480, 720, 0, 0.12, 0.14 * scale);
        scheduleTone(ctx, 'sine', 720, 960, 0.08, 0.12, 0.12 * scale);
        break;
      case 'cameraOff':
        scheduleTone(ctx, 'sine', 720, 440, 0, 0.14, 0.14 * scale);
        break;
      case 'voiceConnected':
        scheduleTone(ctx, 'sine', 440, 554, 0, 0.11, 0.16 * scale);
        scheduleTone(ctx, 'sine', 659, 880, 0.09, 0.18, 0.16 * scale);
        break;
      case 'voiceDisconnected':
        scheduleTone(ctx, 'sine', 660, 440, 0, 0.12, 0.16 * scale);
        scheduleTone(ctx, 'sine', 440, 280, 0.1, 0.18, 0.15 * scale);
        break;
      case 'userJoin':
        scheduleTone(ctx, 'sine', 523.25, 783.99, 0, 0.14, 0.15 * scale);
        break;
      case 'userLeave':
        scheduleTone(ctx, 'sine', 659.25, 440, 0, 0.15, 0.14 * scale);
        break;
      case 'screenShareStart':
      case 'streamStart':
        scheduleTone(ctx, 'triangle', 392, 587, 0, 0.14, 0.15 * scale);
        scheduleTone(ctx, 'triangle', 587, 784, 0.1, 0.16, 0.14 * scale);
        break;
      case 'screenShareStop':
      case 'streamStop':
        scheduleTone(ctx, 'triangle', 640, 380, 0, 0.16, 0.14 * scale);
        break;
      case 'pttActivate':
        scheduleTone(ctx, 'sine', 620, 740, 0, 0.06, 0.11 * scale);
        break;
      case 'pttDeactivate':
        scheduleTone(ctx, 'sine', 540, 410, 0, 0.06, 0.1 * scale);
        break;
      case 'activityLaunch':
        scheduleTone(ctx, 'sine', 523, 659, 0, 0.1, 0.14 * scale);
        scheduleTone(ctx, 'sine', 659, 1046, 0.09, 0.18, 0.14 * scale);
        break;
      case 'activityEnd':
        scheduleTone(ctx, 'sine', 784, 523, 0, 0.16, 0.13 * scale);
        break;
      case 'muteMember':
        scheduleTone(ctx, 'sine', 460, 320, 0, 0.1, 0.12 * scale);
        break;
      case 'deafenMember':
        scheduleTone(ctx, 'sine', 400, 220, 0, 0.14, 0.12 * scale);
        break;
      case 'airhorn':
        scheduleTone(ctx, 'sawtooth', 466.16, 466.16, 0, 0.12, 0.25 * scale);
        scheduleTone(ctx, 'sawtooth', 466.16, 466.16, 0.14, 0.12, 0.25 * scale);
        scheduleTone(ctx, 'sawtooth', 466.16, 450, 0.28, 0.24, 0.25 * scale);
        break;
      case 'quack':
      case 'soundboardQuack':
        scheduleTone(ctx, 'triangle', 320, 155, 0, 0.13, 0.24 * scale);
        scheduleTone(ctx, 'triangle', 310, 145, 0.16, 0.14, 0.22 * scale);
        break;
      case 'badum':
        scheduleTone(ctx, 'triangle', 170, 90, 0, 0.1, 0.26 * scale);
        scheduleTone(ctx, 'triangle', 150, 85, 0.15, 0.1, 0.26 * scale);
        scheduleTone(ctx, 'sine', 640, 520, 0.3, 0.22, 0.2 * scale);
        break;
      case 'golfclap':
      case 'applause': {
        const bufferSize = Math.floor(ctx.sampleRate * 0.55);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = type === 'golfclap' ? 1400 : 1000;
        const g = ctx.createGain();
        g.gain.setValueAtTime(Math.max(0.001, 0.2 * scale), ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
        noise.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        noise.start();
        noise.stop(ctx.currentTime + 0.56);
        break;
      }
      case 'tada':
        scheduleTone(ctx, 'sine', 523.25, 523.25, 0, 0.09, 0.2 * scale);
        scheduleTone(ctx, 'sine', 659.25, 659.25, 0.09, 0.09, 0.2 * scale);
        scheduleTone(ctx, 'sine', 783.99, 783.99, 0.18, 0.09, 0.2 * scale);
        scheduleTone(ctx, 'sine', 1046.5, 1046.5, 0.27, 0.32, 0.22 * scale);
        break;
      case 'bonk':
        scheduleTone(ctx, 'sine', 780, 85, 0, 0.22, 0.32 * scale);
        break;
      case 'cricket':
        scheduleTone(ctx, 'sine', 4200, 4100, 0, 0.08, 0.12 * scale);
        scheduleTone(ctx, 'sine', 4200, 4100, 0.12, 0.08, 0.12 * scale);
        scheduleTone(ctx, 'sine', 4200, 4100, 0.24, 0.12, 0.12 * scale);
        break;
      case 'message':
      case 'chime':
        scheduleTone(ctx, 'sine', 587.33, 880, 0, 0.18, 0.18 * scale);
        break;
      default:
        scheduleTone(ctx, 'sine', 520, 620, 0, 0.12, 0.14 * scale);
    }
  } catch (err) {
    console.debug('Preview sound error', err);
  }
}

export function isVoiceSoundCueEnabled(cueKey: string): boolean {
  if (isGlobalDeafenedState() && cueKey !== 'undeafen') return false;
  const cfg = readLocalVoiceConfig();
  if (cfg.__notifications?.disableAllSounds) return false;
  switch (cueKey) {
    case 'deafen':
      return cfg.soundDeafen !== false;
    case 'undeafen':
      return cfg.soundUndeafen !== false;
    case 'mute':
      return cfg.soundMute !== false;
    case 'unmute':
      return cfg.soundUnmute !== false;
    default: {
      const map = { ...DEFAULT_MORE_SOUNDS_STATE, ...(cfg.moreSoundsState || {}) };
      if (cueKey in map) {
        return map[cueKey] !== false;
      }
      return true;
    }
  }
}

export function playVoiceCue(cueKey: string): void {
  if (!isVoiceSoundCueEnabled(cueKey)) return;
  void playPreviewSound(cueKey);
}
