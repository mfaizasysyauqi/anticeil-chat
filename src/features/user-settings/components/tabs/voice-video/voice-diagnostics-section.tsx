import React from 'react';
import { ChevronDown, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { FormDropdown } from '@/components/ui/form-dropdown';
import { cn } from '@/lib/utils';
import type { VoiceSettingsState } from '@/features/voice/hooks/use-voice-settings';

export interface VoiceDiagnosticsSectionProps {
  t: (key: string, params?: Record<string, any>) => string;
  showDiagnostics: boolean;
  setShowDiagnostics: (val: boolean) => void;
  debugLogging: boolean;
  setDebugLogging: (val: boolean) => void;
  audioSubsystem: string;
  setAudioSubsystem: (val: string) => void;
  webrtcQos: boolean;
  setWebrtcQos: (val: boolean) => void;
  diagnosticPacketCapture: boolean;
  setDiagnosticPacketCapture: (val: boolean) => void;
  onResetAll: () => void;
  settings?: VoiceSettingsState;
}

export const VoiceDiagnosticsSection: React.FC<VoiceDiagnosticsSectionProps> = ({
  t,
  showDiagnostics,
  setShowDiagnostics,
  debugLogging,
  setDebugLogging,
  audioSubsystem,
  setAudioSubsystem,
  webrtcQos,
  setWebrtcQos,
  diagnosticPacketCapture,
  setDiagnosticPacketCapture,
  onResetAll,
  settings,
}) => {
  const handleExportSnapshot = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      voiceSettings: settings || null,
      liveRtcStats:
        typeof window !== 'undefined'
          ? (window as any).__anticeilLatestRtcStats || null
          : null,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anticeil-voice-diagnostics-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div id="voice-advanced" className="scroll-mt-6 space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Advanced')}</h2>
      </div>

      {/* Accordion: Show Diagnostic Settings */}
      <div className="border border-border/70 rounded-xl overflow-hidden bg-card">
        <button
          type="button"
          onClick={() => setShowDiagnostics(!showDiagnostics)}
          className="w-full flex items-center justify-between p-4 text-left hover:bg-muted/30 transition-colors cursor-pointer"
        >
          <div>
            <div className="text-xs font-bold text-foreground">
              {t('Show Diagnostic Settings')}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              {t(
                'Settings that collect technical data for Anticeil Support to analyze, such as debug logging and audio recording',
              )}
            </div>
          </div>
          <ChevronDown
            className={cn(
              'w-4 h-4 text-muted-foreground transition-transform duration-200 shrink-0',
              showDiagnostics && 'rotate-180',
            )}
          />
        </button>

        {showDiagnostics && (
          <div className="p-4 pt-1 space-y-4 border-t border-border/60 bg-muted/10">
            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Debug Logging')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Mencatat log koneksi WebRTC secara detail ke console')}
                </div>
              </div>
              <Switch checked={debugLogging} onCheckedChange={setDebugLogging} />
            </div>

            <div className="py-1 max-w-xs">
              <FormDropdown
                size="sm"
                label={t('Audio Subsystem')}
                value={audioSubsystem}
                onChange={(val) => setAudioSubsystem(val)}
                options={[
                  { value: 'standard', label: t('Standard (Recommended)') },
                  { value: 'legacy', label: t('Legacy Audio Stack') },
                  { value: 'experimental', label: t('Experimental Low-Latency') },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('WebRTC High Priority QoS')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Mengaktifkan DSCP Expedited Forwarding packet tagging')}
                </div>
              </div>
              <Switch checked={webrtcQos} onCheckedChange={setWebrtcQos} />
            </div>

            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Diagnostic Packet Capture')}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {t('Simpan dump statistik RTC untuk investigasi masalah jaringan')}
                </div>
              </div>
              <Switch
                checked={diagnosticPacketCapture}
                onCheckedChange={setDiagnosticPacketCapture}
              />
            </div>

            <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-3">
              <span className="text-[11px] text-muted-foreground">
                {t('Diagnostic Telemetry Ready')}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportSnapshot}
                className="h-8 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t('Export Diagnostic Snapshot')}</span>
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Reset all Voice & Video settings */}
      <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-destructive/20 bg-destructive/5">
        <div>
          <div className="text-xs font-bold text-foreground">
            {t('Reset all Voice & Video settings')}
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">
            {t('Return to the default set of Voice & Video settings.')}
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={onResetAll}
          className="border-destructive/50 text-destructive-text hover:bg-destructive/10 hover:text-destructive-text font-bold text-xs px-4 py-2 rounded-md shrink-0 cursor-pointer transition-colors"
        >
          {t('Reset')}
        </Button>
      </div>
    </div>
  );
};
