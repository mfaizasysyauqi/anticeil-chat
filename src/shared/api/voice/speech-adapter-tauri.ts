import type { TauriAudioDeviceInfo } from './speech-adapter-types';
import { getBrowserFingerprintHash, isTauriRuntime } from './speech-adapter-utils';
import { WebSpeechAdapter } from './speech-adapter-web';

/**
 * Tauri Desktop bridge invoking Rust commands for stealth content protection,
 * hardware device hash anti-abuse lock, WASAPI system loopback, and Virtual Mic routing.
 */
export class TauriDesktopAdapter extends WebSpeechAdapter {
  private async invokeCmd<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
    if (!isTauriRuntime()) return null;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<T>(cmd, args);
    } catch {
      return null;
    }
  }

  async getDeviceHardwareHash(): Promise<string> {
    const nativeHash = await this.invokeCmd<string>('get_device_hardware_hash');
    if (nativeHash && /^[a-f0-9]{64}$/i.test(nativeHash)) {
      return nativeHash;
    }
    return getBrowserFingerprintHash();
  }

  async setStealthMode(enabled: boolean): Promise<boolean> {
    const res = await this.invokeCmd<boolean>('set_stealth_mode', { enabled });
    return res === true;
  }

  async listAudioDevices(): Promise<TauriAudioDeviceInfo[]> {
    const devices = await this.invokeCmd<TauriAudioDeviceInfo[]>('list_audio_devices');
    return Array.isArray(devices) ? devices : [];
  }

  async startSystemLoopback(deviceId?: string): Promise<boolean> {
    const res = await this.invokeCmd<{ started?: boolean }>('start_system_loopback', {
      deviceId: deviceId || null,
    });
    return Boolean(res?.started);
  }

  async routePcmToVirtualMic(payload: {
    pcmBase64: string;
    sampleRate: number;
    deviceId?: string;
  }): Promise<boolean> {
    const res = await this.invokeCmd<{ routed?: boolean }>('route_tts_to_virtual_mic', {
      pcmBase64: payload.pcmBase64,
      sampleRate: payload.sampleRate,
      deviceId: payload.deviceId || null,
    });
    return Boolean(res?.routed);
  }

  async stopVirtualMic(): Promise<void> {
    await this.invokeCmd('stop_virtual_mic');
  }

  async setPhysicalMicMuted(muted: boolean): Promise<boolean> {
    const res = await this.invokeCmd<boolean>('set_physical_mic_muted', { muted });
    return res === true;
  }
}
