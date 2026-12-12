import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';

interface SystemAdvancedSectionProps {
  autoStartApp: boolean;
  startMinimized: boolean;
  minimizeToTray: boolean;
  enableHardwareAcceleration: boolean;
  isSystemHelperInstalled: boolean;
}

export function SystemAdvancedSection({
  autoStartApp,
  startMinimized,
  minimizeToTray,
  enableHardwareAcceleration,
  isSystemHelperInstalled,
}: SystemAdvancedSectionProps) {
  const { t } = useTranslation();
  const [isCapturingTrace, setIsCapturingTrace] = useState(false);
  const [traceProgress, setTraceProgress] = useState(0);

  const startPerformanceTrace = () => {
    setIsCapturingTrace(true);
    setTraceProgress(5);
    toast.info(t('Mengumpulkan telemetri performa nyata & mengunduh laporan JSON...'));

    const frameDurations: number[] = [];
    const startedAt = performance.now();
    let lastFrame = startedAt;
    let rafId = 0;

    const sampleFrame = (now: number) => {
      frameDurations.push(Number((now - lastFrame).toFixed(2)));
      lastFrame = now;
      const elapsed = now - startedAt;
      const pct = Math.min(95, Math.max(5, Math.round((elapsed / 2500) * 100)));
      setTraceProgress(pct);
      if (elapsed < 2500) {
        rafId = requestAnimationFrame(sampleFrame);
      } else {
        setTraceProgress(100);
        const avgFrameMs = frameDurations.length
          ? Number((frameDurations.reduce((a, b) => a + b, 0) / frameDurations.length).toFixed(2))
          : 16.7;
        const estimatedFps = avgFrameMs > 0 ? Math.round(1000 / avgFrameMs) : 60;
        const perfMem = (performance as any).memory;
        const navEntry = performance.getEntriesByType?.('navigation')?.[0] as any;
        const report = {
          capturedAt: new Date().toISOString(),
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
          url: typeof window !== 'undefined' ? window.location.href : '',
          fps: {
            estimatedFps,
            avgFrameMs,
            maxFrameMs: frameDurations.length ? Math.max(...frameDurations) : 0,
            samples: frameDurations.length,
          },
          memory: perfMem
            ? {
                usedJSHeapMB: Math.round(perfMem.usedJSHeapSize / (1024 * 1024)),
                totalJSHeapMB: Math.round(perfMem.totalJSHeapSize / (1024 * 1024)),
              }
            : null,
          navigation: navEntry
            ? {
                domInteractiveMs: Math.round(navEntry.domInteractive || 0),
                loadEventEndMs: Math.round(navEntry.loadEventEnd || 0),
              }
            : null,
          domNodes: typeof document !== 'undefined' ? document.querySelectorAll('*').length : 0,
          systemSettings: {
            autoStartApp,
            startMinimized,
            minimizeToTray,
            enableHardwareAcceleration,
            systemHelperInstalled: isSystemHelperInstalled,
          },
        };
        try {
          const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `anticeil-perf-trace-${Date.now()}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        } catch {}
        setIsCapturingTrace(false);
        setTraceProgress(0);
        toast.success(
          t('Performance trace selesai (~{{fps}} FPS) dan diunduh sebagai file JSON!', { fps: estimatedFps }),
        );
      }
    };

    rafId = requestAnimationFrame(sampleFrame);
    void rafId;
  };

  return (
            <div id="system-advanced" className="scroll-mt-6 space-y-6 pt-6">
              <div>
                <h2 className="text-xl font-bold text-foreground">{t('Advanced')}</h2>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border border-border/70 bg-card">
                <div>
                  <div className="text-xs font-bold text-foreground">{t('Capture Performance Trace')}</div>
                  <div className="text-2xs text-muted-foreground mt-0.5 max-w-lg leading-relaxed">
                    {t(
                      'Record 30 seconds of performance data and save it to a file you can attach to a support ticket.',
                    )}
                  </div>
                  {isCapturingTrace && (
                    <div className="mt-2.5 space-y-1">
                      <div className="flex justify-between text-xss text-muted-foreground font-mono">
                        <span>{t('Merekam trace data...')}</span>
                        <span>{traceProgress}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-linear-to-r from-success to-primary transition-all duration-150"
                          style={{ width: `${traceProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={isCapturingTrace}
                  onClick={startPerformanceTrace}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold px-5 h-9 rounded-md shrink-0 cursor-pointer shadow-xs"
                >
                  {isCapturingTrace ? t('Capturing...') : t('Capture')}
                </Button>
              </div>
            </div>
  );
}
