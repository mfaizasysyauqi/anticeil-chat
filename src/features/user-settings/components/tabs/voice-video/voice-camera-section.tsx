import React, { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { FormDropdown } from '@/components/ui/form-dropdown';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import type { VoiceSettingsState } from '@/features/voice/hooks/use-voice-settings';
import {
  acquireCameraStream,
  createVideoBackgroundStream,
  VIDEO_BACKGROUND_PRESETS,
  type VideoBackgroundHandle,
} from '@/features/voice/utils/voice-media-pipeline';

export interface VoiceCameraSectionProps {
  settings: VoiceSettingsState;
  updateSetting: <K extends keyof VoiceSettingsState>(key: K, val: VoiceSettingsState[K]) => void;
  updateSettings?: (patch: Partial<VoiceSettingsState>) => void;
  videoInputDevices: MediaDeviceInfo[];
  resetSignal?: number;
}

export function VoiceCameraSection({
  settings,
  updateSetting,
  updateSettings,
  videoInputDevices,
  resetSignal = 0,
}: VoiceCameraSectionProps) {
  const { t } = useTranslation();
  const [isCameraTesting, setIsCameraTesting] = useState(false);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const rawStreamRef = useRef<MediaStream | null>(null);
  const bgProcessorRef = useRef<VideoBackgroundHandle | null>(null);
  const customFileInputRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);

  const selectedVideoBackground = settings?.videoBackground || 'none';

  const stopCameraTest = () => {
    if (bgProcessorRef.current) {
      bgProcessorRef.current.cleanup();
      bgProcessorRef.current = null;
    }
    if (rawStreamRef.current) {
      rawStreamRef.current.getTracks().forEach((track) => track.stop());
      rawStreamRef.current = null;
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
    setIsCameraTesting(false);
  };

  const startCameraTest = async () => {
    try {
      stopCameraTest();
      const raw = await acquireCameraStream(settings);
      if (!mountedRef.current) {
        raw.getTracks().forEach((tr) => tr.stop());
        return;
      }
      rawStreamRef.current = raw;

      const processed = createVideoBackgroundStream(
        raw,
        selectedVideoBackground,
        settings.customVideoBackgroundUrl,
      );
      bgProcessorRef.current = processed;

      setIsCameraTesting(true);
      requestAnimationFrame(() => {
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = processed.stream;
          cameraVideoRef.current.play().catch(() => {});
        }
      });
    } catch {
      toast.error(t('Kamera tidak ditemukan atau izin akses ditolak'));
      setIsCameraTesting(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopCameraTest();
    };
  }, []);

  useEffect(() => {
    if (resetSignal > 0) {
      stopCameraTest();
    }
  }, [resetSignal]);

  // Live update background filter when testing
  useEffect(() => {
    if (isCameraTesting && bgProcessorRef.current) {
      bgProcessorRef.current.updateBackground(
        selectedVideoBackground,
        settings.customVideoBackgroundUrl,
      );
    }
  }, [isCameraTesting, selectedVideoBackground, settings.customVideoBackgroundUrl]);

  // Restart preview when switching active camera device while testing
  useEffect(() => {
    if (isCameraTesting) {
      void startCameraTest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.cameraDeviceId]);

  const cameraOptions = React.useMemo(() => {
    const filtered = videoInputDevices.filter(
      (d) => d.deviceId && d.deviceId !== 'default',
    );
    return [
      { value: 'default', label: `📷 ${t('Default Camera (System)')}` },
      ...filtered.map((d, idx) => ({
        value: d.deviceId,
        label: `📷 ${d.label || `${t('Camera')} ${idx + 1} (${d.deviceId.slice(0, 5)})`}`,
      })),
    ];
  }, [videoInputDevices, t]);

  const handleCustomBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 1280;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        if (updateSettings) {
          updateSettings({
            videoBackground: 'custom',
            customVideoBackgroundUrl: dataUrl,
          });
        } else {
          updateSetting('customVideoBackgroundUrl', dataUrl);
          updateSetting('videoBackground', 'custom');
        }
        toast.success(
          t('Video background set to {{label}}', { label: t('Custom') }),
        );
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div id="voice-camera" className="scroll-mt-6 space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Camera')}</h2>
      </div>

      {/* Test Video Button & Preview */}
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            onClick={isCameraTesting ? stopCameraTest : startCameraTest}
            className={cn(
              'px-6 py-2.5 h-10 text-xs font-bold rounded-md transition-all cursor-pointer shadow-sm',
              isCameraTesting
                ? 'bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground'
                : 'bg-primary hover:bg-primary/90 text-primary-foreground',
            )}
          >
            {isCameraTesting ? t('Stop Video') : t('Test Video')}
          </Button>
        </div>

        {isCameraTesting && (
          <div className="w-full max-w-lg aspect-video rounded-xl bg-scrim border border-border/80 overflow-hidden relative shadow-lg">
            <video
              ref={cameraVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
            <div className="absolute top-3 left-3 bg-scrim/85 backdrop-blur-md px-2.5 py-1 rounded-full text-[10px] font-semibold text-scrim-foreground flex items-center gap-1.5 border border-scrim-border">
              <span className="size-2 rounded-full bg-success animate-pulse" />
              <span>{t('Camera Active Preview')}</span>
            </div>
          </div>
        )}
      </div>

      {/* Always preview video switch */}
      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
        <div>
          <div className="text-xs font-bold text-foreground">
            {t('Always preview video')}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {t('Pops up preview modal every time you turn on video')}
          </div>
        </div>
        <Switch
          checked={settings.alwaysPreviewVideo}
          onCheckedChange={(val) => updateSetting('alwaysPreviewVideo', val)}
        />
      </div>

      {/* Camera dropdown */}
      <div className="max-w-md">
        <FormDropdown
          label={t('Camera')}
          value={settings.cameraDeviceId}
          onChange={(val) => updateSetting('cameraDeviceId', val)}
          options={cameraOptions}
        />
        <p className="text-[11px] text-muted-foreground mt-1">
          {t('Looking for more camera options? Check out your')}{' '}
          <a
            href="https://docs.anticeil.com/docs/features/voice"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline cursor-pointer font-medium"
          >
            {t('system camera settings')}
          </a>
          .
        </p>
      </div>

      {/* Video Background Picker Grid */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
            {t('Video Background')}
          </label>
          <input
            ref={customFileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleCustomBgUpload}
          />
          {selectedVideoBackground === 'custom' && (
            <button
              type="button"
              onClick={() => customFileInputRef.current?.click()}
              className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            >
              {t('Upload Custom Background')}
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {VIDEO_BACKGROUND_PRESETS.map((bg) => {
            const isSelected = selectedVideoBackground === bg.id;
            const bgLabel = t(bg.labelKey);
            const hasCustomImg = bg.id === 'custom' && Boolean(settings.customVideoBackgroundUrl);
            return (
              <button
                key={bg.id}
                type="button"
                onClick={() => {
                  if (bg.id === 'custom') {
                    if (settings.customVideoBackgroundUrl) {
                      updateSetting('videoBackground', 'custom');
                      toast.success(
                        t('Video background set to {{label}}', { label: bgLabel }),
                      );
                    } else {
                      customFileInputRef.current?.click();
                    }
                    return;
                  }
                  updateSetting('videoBackground', bg.id);
                  toast.success(
                    t('Video background set to {{label}}', { label: bgLabel }),
                  );
                }}
                style={
                  hasCustomImg
                    ? {
                        backgroundImage: `url(${settings.customVideoBackgroundUrl})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }
                    : undefined
                }
                className={cn(
                  'relative aspect-video rounded-xl overflow-hidden border-2 transition-all p-2 flex flex-col justify-end cursor-pointer group',
                  isSelected
                    ? 'border-primary ring-2 ring-primary/40 shadow-md'
                    : 'border-border/60 hover:border-border hover:shadow-xs',
                  !hasCustomImg && (bg.grad ? `bg-linear-to-br ${bg.grad}` : 'bg-card'),
                )}
              >
                {bg.isNew && (
                  <span className="absolute top-2 left-2 bg-primary text-primary-foreground text-[9px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider shadow-xs">
                    {t('NEW')}
                  </span>
                )}
                {bg.isVideo && (
                  <span className="absolute top-2 right-2 bg-scrim/85 backdrop-blur-xs text-scrim-foreground text-[10px] size-5 rounded-full flex items-center justify-center">
                    ▶
                  </span>
                )}
                {bg.icon && !hasCustomImg && (
                  <div className="absolute inset-0 flex items-center justify-center text-xl font-bold text-muted-foreground/80 group-hover:scale-110 transition-transform">
                    {bg.icon}
                  </div>
                )}
                <span
                  className={cn(
                    'relative z-10 text-[11px] font-bold text-left',
                    bg.grad || hasCustomImg ? 'text-scrim-foreground drop-shadow-md' : 'text-foreground',
                  )}
                >
                  {bgLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
