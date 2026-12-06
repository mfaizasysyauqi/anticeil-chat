import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { FormDropdown } from '@/components/ui/form-dropdown';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import {
  getEffectivePlanId,
  hasHighFpsStreamAccess,
  hasHighResStreamAccess,
  resolveEffectiveStreamQuality,
} from '@/features/billing/lib/plan-entitlements';
import type {
  StreamFpsType,
  StreamResolutionType,
  VoiceSettingsState,
} from '@/features/voice/hooks/use-voice-settings';

export interface VoiceStreamingSectionProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, val: VoiceSettingsState[K]) => void;
}

export function VoiceStreamingSection({
  settings,
  updateSetting,
}: VoiceStreamingSectionProps) {
  const { t } = useTranslation();
  const [showAdvancedStream, setShowAdvancedStream] = useState(false);
  const [planId, setPlanId] = useState(() => getEffectivePlanId());

  useEffect(() => {
    const syncPlan = () => setPlanId(getEffectivePlanId());
    window.addEventListener('anticeil_subscription_changed', syncPlan);
    return () => window.removeEventListener('anticeil_subscription_changed', syncPlan);
  }, []);

  const canHighRes = hasHighResStreamAccess(planId);
  const canHighFps = hasHighFpsStreamAccess(planId);

  const showStreamPreviews = settings.showStreamPreviews ?? true;
  const effectiveQuality = resolveEffectiveStreamQuality(
    settings.streamResolution ?? '1080p',
    settings.streamFps ?? 60,
    planId,
  );
  const streamResolution = effectiveQuality.resolution;
  const streamFps = effectiveQuality.fps;
  const streamAttenuation = settings.streamAttenuation ?? true;
  const streamAttenuationStrength = settings.streamAttenuationStrength ?? 75;
  const screenHardwareAccel = settings.screenHardwareAccel ?? true;
  const openH264 = settings.openH264 ?? true;

  const openNectarUpgrade = (featureLabel: string) => {
    toast.info(featureLabel);
    window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'nitro' } }));
  };

  return (
    <div id="voice-streaming" className="scroll-mt-6 space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Streaming')}</h2>
      </div>

      {/* Resolution & FPS Defaults */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormDropdown
          label={t('Stream Quality')}
          value={streamResolution}
          onChange={(val) => {
            if (!canHighRes && val !== '720p') {
              openNectarUpgrade(t('Streaming Full HD hingga 4K (2160p) & Source tersedia di paket Nectar & Royal Enterprise.'));
              return;
            }
            updateSetting('streamResolution', val as StreamResolutionType);
          }}
          options={[
            { value: '720p', label: '720p (HD)' },
            { value: '1080p', label: canHighRes ? '1080p (Full HD)' : `1080p (Full HD · ${t('Nectar')})` },
            { value: '1440p', label: canHighRes ? '1440p (2K QHD)' : `1440p (2K QHD · ${t('Nectar')})` },
            { value: '2160p', label: canHighRes ? '2160p (4K UHD)' : `2160p (4K UHD · ${t('Nectar')})` },
            { value: 'source', label: canHighRes ? t('Source') : `${t('Source')} (${t('Nectar')})` },
          ]}
        />
        <FormDropdown
          label={t('Stream Frame Rate')}
          value={String(streamFps)}
          onChange={(val) => {
            const fpsNum = Number(val) as StreamFpsType;
            if (!canHighFps && fpsNum > 30) {
              openNectarUpgrade(t('Streaming 60 FPS tersedia mulai paket Pollen, Nectar, dan Royal Enterprise.'));
              return;
            }
            updateSetting('streamFps', fpsNum);
          }}
          options={[
            { value: '15', label: '15 FPS' },
            { value: '30', label: '30 FPS' },
            { value: '60', label: canHighFps ? '60 FPS' : `60 FPS (${t('Pollen+')})` },
          ]}
        />
      </div>

      {/* Show Stream Previews switch */}
      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
        <div>
          <div className="text-xs font-bold text-foreground">
            {t('Show Stream Previews')}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {t('Allows others to see a preview of your stream before they join.')}
          </div>
        </div>
        <Switch
          checked={showStreamPreviews}
          onCheckedChange={(val) => updateSetting('showStreamPreviews', val)}
        />
      </div>

      {/* Show Advanced Stream Settings Accordion */}
      <div className="border border-border/70 rounded-xl overflow-hidden bg-card">
        <button
          type="button"
          onClick={() => setShowAdvancedStream(!showAdvancedStream)}
          className="w-full flex items-center justify-between p-4 text-left hover:bg-muted/30 transition-colors cursor-pointer"
        >
          <div>
            <div className="text-xs font-bold text-foreground">
              {t('Show Advanced Stream Settings')}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              {t('Stream Attenuation, Stream Attenuation Strength, and more')}
            </div>
          </div>
          <ChevronDown
            className={cn(
              'w-4 h-4 text-muted-foreground transition-transform duration-200 shrink-0',
              showAdvancedStream && 'rotate-180',
            )}
          />
        </button>

        {showAdvancedStream && (
          <div className="p-4 pt-1 space-y-4 border-t border-border/60 bg-muted/10">
            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Stream Attenuation')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Menurunkan volume game saat Anda berbicara saat live stream')}
                </div>
              </div>
              <Switch
                checked={streamAttenuation}
                onCheckedChange={(val) => updateSetting('streamAttenuation', val)}
              />
            </div>

            <div
              className={cn(
                'space-y-1.5 py-1 transition-opacity',
                !streamAttenuation && 'opacity-50 pointer-events-none',
              )}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground">
                  {t('Stream Attenuation Strength')}
                </span>
                <span className="text-[11px] text-muted-foreground font-mono">
                  {streamAttenuationStrength}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                disabled={!streamAttenuation}
                value={streamAttenuationStrength}
                onChange={(e) =>
                  updateSetting('streamAttenuationStrength', Number(e.target.value))
                }
                className="w-full h-2 bg-muted/60 rounded-lg appearance-none cursor-pointer accent-primary"
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Hardware Acceleration for Screen Capture')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Menggunakan akselerasi GPU untuk screen sharing tanpa lag')}
                </div>
              </div>
              <Switch
                checked={screenHardwareAccel}
                onCheckedChange={(val) => updateSetting('screenHardwareAccel', val)}
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Use OpenH264 Video Codec by Cisco')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Codec kompresi video standar berkinerja tinggi')}
                </div>
              </div>
              <Switch
                checked={openH264}
                onCheckedChange={(val) => updateSetting('openH264', val)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
