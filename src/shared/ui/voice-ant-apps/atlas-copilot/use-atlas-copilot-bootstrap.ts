import React, { useEffect } from 'react';
import {
  copilotApi,
  type CopilotEntitlementStateDto,
  type ParsedCvSummary,
} from '@/shared/api/copilot/copilot-api';
import {
  createSpeechEngineAdapter,
  isTauriRuntime,
} from '@/shared/api/voice/speech-adapter';

interface UseAtlasCopilotBootstrapOptions {
  adapterRef: React.MutableRefObject<ReturnType<typeof createSpeechEngineAdapter> | null>;
  targetRoleRef: React.MutableRefObject<string>;
  sessionIdRef: React.MutableRefObject<string | null>;
  setDeviceHash: (hash: string) => void;
  setHasVirtualMic: (hasVirtualMic: boolean) => void;
  setEntitlementState: (state: CopilotEntitlementStateDto | null) => void;
  setDewMinutes: (minutes: number) => void;
  setWarmupRemainingSec: (seconds: number | null) => void;
  setTrialRemainingSec: (seconds: number) => void;
  setCvProfile: (profile: ParsedCvSummary | null) => void;
  setTargetRole: (role: string) => void;
}

export function useAtlasCopilotBootstrap({
  adapterRef,
  targetRoleRef,
  sessionIdRef,
  setDeviceHash,
  setHasVirtualMic,
  setEntitlementState,
  setDewMinutes,
  setWarmupRemainingSec,
  setTrialRemainingSec,
  setCvProfile,
  setTargetRole,
}: UseAtlasCopilotBootstrapOptions) {
  useEffect(() => {
    let active = true;
    const adapter = adapterRef.current!;

    void (async () => {
      const hash = await adapter.getDeviceHardwareHash();
      if (!active) return;
      setDeviceHash(hash);

      if (isTauriRuntime()) {
        const devs = await adapter.listAudioDevices();
        if (active) {
          setHasVirtualMic(devs.some((d) => d.isVirtual));
        }
      }

      const st = await copilotApi.getState(hash);
      if (!active || !st) return;
      setEntitlementState(st);
      setDewMinutes(st.dewMinutesRemaining);
      setWarmupRemainingSec(st.warmupSecondsRemaining);
      setTrialRemainingSec(st.freeTrialRemainingSeconds);
      if (st.cvProfile) {
        setCvProfile(st.cvProfile);
        if (!targetRoleRef.current && st.cvProfile.headline) {
          setTargetRole(st.cvProfile.headline);
        }
      }
    })();

    return () => {
      active = false;
      adapter.stopRecognition();
      adapter.stopSpeaking();
      adapter.disconnect();
      if (sessionIdRef.current) {
        void copilotApi.endSession(sessionIdRef.current);
      }
      if (isTauriRuntime()) {
        void adapter.setStealthMode(false);
        void adapter.stopVirtualMic();
        void adapter.setPhysicalMicMuted(false);
      }
    };
  }, []);
}
