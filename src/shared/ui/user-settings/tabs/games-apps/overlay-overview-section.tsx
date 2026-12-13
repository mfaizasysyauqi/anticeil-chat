import { useEffect, useState, type KeyboardEvent } from 'react';
import { ChevronRight, RotateCcw, CheckCircle2, BellRing, Layers, Monitor } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  DEFAULT_USER_SETTINGS,
  type OverlaySettings,
} from '@/shared/api/user-settings/user-settings-api';
import {
  desktopOverlayBridge,
  dispatchOverlayCommand,
} from '@/shared/api/overlay/overlay-api';
import type {
  OverlayMonitorInfo,
  OverlayReportItem,
} from '@/shared/contracts/overlay/overlay';;

interface OverlayOverviewSectionProps {
  overlay: OverlaySettings;
  updateOverlay: (patch: Partial<OverlaySettings>) => void;
  isDesktop: boolean;
  opacity: number;
  isEditingOverlayKeybind: boolean;
  tempOverlayKeybind: string;
  onTempOverlayKeybindChange: (value: string) => void;
  onEditingOverlayKeybindChange: (editing: boolean) => void;
  onKeybindCapture: (e: KeyboardEvent<HTMLDivElement>) => void;
  reportsHistory: OverlayReportItem[];
  onOpenReportDialog: () => void;
}

export function OverlayOverviewSection({
  overlay,
  updateOverlay,
  isDesktop,
  opacity,
  isEditingOverlayKeybind,
  tempOverlayKeybind,
  onTempOverlayKeybindChange,
  onEditingOverlayKeybindChange,
  onKeybindCapture,
  reportsHistory,
  onOpenReportDialog,
}: OverlayOverviewSectionProps) {
  const { t } = useTranslation();
  const [monitors, setMonitors] = useState<OverlayMonitorInfo[]>([]);

  useEffect(() => {
    if (!isDesktop) return;
    let active = true;
    desktopOverlayBridge
      .listOverlayMonitors()
      .then((list) => {
        if (active) setMonitors(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isDesktop]);

  return (
    <div id="overlay-overview" className="scroll-mt-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Aplikasi Overlay')}
          </h2>
        </div>

        {/* Live Runtime Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!overlay.enableOverlay && !overlay.enableLegacyOverlay}
            onClick={() => {
              dispatchOverlayCommand({
                type: 'test-notification',
                category: 'messages',
                title: t('Anticeil Overlay'),
                body: t('Ini pratinjau notifikasi overlay real-time Anda.'),
              });
            }}
            className="h-8 px-3 text-xs gap-1.5 cursor-pointer"
          >
            <BellRing className="size-3.5 text-primary" />
            <span>{t('Uji Notifikasi')}</span>
          </Button>

          <Button
            type="button"
            size="sm"
            variant="default"
            disabled={!overlay.enableOverlay && !overlay.enableLegacyOverlay}
            onClick={() => dispatchOverlayCommand({ type: 'open-unlocked' })}
            className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
          >
            <Layers className="size-3.5" />
            <span>{t('Buka Overlay')}</span>
          </Button>
        </div>
      </div>

      {/* Card 1: Enable Overlay */}
      <div className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:border-border transition-colors">
        <div className="space-y-1 pr-4">
          <div className="text-sm font-semibold text-foreground">
            {t('Enable Overlay')}
          </div>
          <div className="text-xs text-muted-foreground">
            {t(
              'Lighter, faster, and more customizable. Requires Borderless display setting.',
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Switch
            checked={overlay.enableOverlay}
            onCheckedChange={(checked) => {
              updateOverlay({ enableOverlay: checked });
              toast.success(
                checked ? t('Overlay diaktifkan') : t('Overlay dinonaktifkan'),
              );
            }}
          />
          <ChevronRight className="size-4 text-muted-foreground" />
        </div>
      </div>

      {/* Card 2: Enable Legacy Overlay */}
      <div className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:border-border transition-colors">
        <div className="space-y-1 pr-4">
          <div className="text-sm font-semibold text-foreground">
            {t('Enable Legacy Overlay')}
          </div>
          <div className="text-xs text-muted-foreground">
            {t('Legacy Overlay available for all supported games.')}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Switch
            checked={overlay.enableLegacyOverlay}
            onCheckedChange={(checked) => {
              updateOverlay({ enableLegacyOverlay: checked });
              toast.success(
                checked
                  ? t('Legacy Overlay diaktifkan')
                  : t('Legacy Overlay dinonaktifkan'),
              );
            }}
          />
          <ChevronRight className="size-4 text-muted-foreground" />
        </div>
      </div>

      {/* Optional Desktop Always-On-Top toggle when running inside Tauri Desktop */}
      {isDesktop && (
        <div className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:border-border transition-colors">
          <div className="space-y-1 pr-4">
            <div className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Monitor className="size-4 text-primary" />
              <span>{t('Pin Desktop Overlay (Always on Top)')}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              {t('Menampilkan jendela desktop Anticeil di atas aplikasi lain saat Overlay aktif atau Voice Widget di-pin.')}
            </div>
          </div>
          <Switch
            checked={Boolean(overlay.alwaysOnTopDesktop)}
            onCheckedChange={(checked) => {
              updateOverlay({ alwaysOnTopDesktop: checked });
              toast.success(
                checked
                  ? t('Desktop Always-on-Top diaktifkan')
                  : t('Desktop Always-on-Top dinonaktifkan'),
              );
            }}
          />
        </div>
      )}

      {isDesktop && monitors.length > 1 && (
        <div className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:border-border transition-colors">
          <div className="space-y-1 pr-4">
            <div className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Monitor className="size-4 text-primary" />
              <span>{t('Monitor Overlay')}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              {t('Pilih monitor tempat overlay ditampilkan.')}
            </div>
          </div>
          <Select
            value={String(overlay.overlayMonitorIndex ?? 0)}
            onValueChange={(value) => {
              updateOverlay({ overlayMonitorIndex: Number(value) });
              toast.success(t('Monitor overlay diperbarui'));
            }}
          >
            <SelectTrigger className="w-52 h-9 bg-card border-border/80 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-popover border-border/80 text-popover-foreground">
              {monitors.map((monitor) => (
                <SelectItem
                  key={monitor.index}
                  value={String(monitor.index)}
                  className="text-xs"
                >
                  {monitor.name}
                  {monitor.isPrimary ? ` (${t('Utama')})` : ''} - {monitor.width}x
                  {monitor.height}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Card 3: Report a Problem (Fullstack Bug Report + Ticket History) */}
      <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1 pr-2 sm:pr-4">
            <div className="text-sm font-semibold text-foreground">
              {t('Report a Problem')}
            </div>
            <div className="text-xs text-muted-foreground">
              {t(
                "If Overlay isn't working as expected, let us know so we can fix it.",
              )}
            </div>
          </div>
          <Button
            size="sm"
            onClick={onOpenReportDialog}
            className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs px-5 h-9 rounded-lg font-semibold shrink-0 cursor-pointer self-start sm:self-auto"
          >
            {t('Report')}
          </Button>
        </div>

        {reportsHistory.length > 0 && (
          <div className="pt-2 border-t border-border/50 space-y-1.5">
            <div className="text-xss font-bold label-caps text-muted-foreground">
              {t('Riwayat Laporan Anda')} ({reportsHistory.length})
            </div>
            <div className="space-y-1 max-h-28 overflow-y-auto custom-scrollbar">
              {reportsHistory.slice(0, 3).map((rep) => (
                <div
                  key={rep.id}
                  className="flex items-center justify-between gap-2 text-2xs bg-muted/40 rounded-lg px-2.5 py-1.5"
                >
                  <span className="truncate font-medium text-foreground">
                    <span className="font-mono text-primary mr-1.5">#{rep.id}</span>
                    {rep.title}
                  </span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-success/15 text-success-text text-xss font-bold label-caps shrink-0">
                    <CheckCircle2 className="size-2.5" />
                    {rep.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-border/40 space-y-4">
        {/* Toggle Overlay Lock with Live Keybind Capture */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 py-2">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Toggle Overlay Lock')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Tekan shortcut ini kapan saja untuk membuka atau mengunci Overlay HUD.')}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {isEditingOverlayKeybind ? (
              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <div
                  tabIndex={0}
                  data-overlay-keybind-capture="true"
                  onKeyDown={onKeybindCapture}
                  className="h-8 min-w-32 px-3 rounded-lg border-2 border-primary bg-primary/10 text-xs font-mono font-bold text-primary flex items-center justify-center animate-pulse focus:outline-hidden cursor-text"
                  title={t('Tekan kombinasi tombol di keyboard Anda')}
                >
                  {tempOverlayKeybind || t('Tekan shortcut...')}
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() =>
                    onTempOverlayKeybindChange(DEFAULT_USER_SETTINGS.overlay.overlayLockKeybind)
                  }
                  className="size-8 cursor-pointer"
                  title={t('Reset Default')}
                >
                  <RotateCcw className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-8 px-3 text-xs bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
                  onClick={() => {
                    const cleaned =
                      tempOverlayKeybind.trim() ||
                      DEFAULT_USER_SETTINGS.overlay.overlayLockKeybind;
                    updateOverlay({ overlayLockKeybind: cleaned });
                    onEditingOverlayKeybindChange(false);
                    toast.success(t('Shortcut lock overlay diperbarui!'));
                  }}
                >
                  {t('Simpan')}
                </Button>
              </div>
            ) : (
              <>
                <div className="px-3 py-1.5 rounded-lg bg-muted border border-border/70 text-xs font-mono font-bold text-foreground tracking-wider">
                  {overlay.overlayLockKeybind}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    onTempOverlayKeybindChange(overlay.overlayLockKeybind);
                    onEditingOverlayKeybindChange(true);
                  }}
                  className="h-8 px-3 text-xs bg-muted hover:bg-accent text-foreground font-semibold rounded-lg cursor-pointer"
                >
                  {t('Edit Keybind')}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Opacity Slider */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-t border-border/40">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Transparansi Overlay')} ({opacity}%)
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Atur tingkat kejernihan latar widget saat Overlay tampil di layar.')}
            </div>
          </div>
          <input
            type="range"
            min={55}
            max={100}
            value={opacity}
            onChange={(e) => updateOverlay({ overlayOpacity: Number(e.target.value) })}
            className="w-full sm:w-44 accent-primary cursor-pointer"
          />
        </div>

        {/* Enable overlay clickable regions */}
        <div className="flex items-center justify-between gap-4 py-2 border-t border-border/40">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Enable overlay clickable regions')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t(
                'Allows areas of the overlay (ie notifications) to be clickable while the overlay is locked.',
              )}
            </div>
          </div>
          <Switch
            checked={overlay.enableClickableRegions}
            onCheckedChange={(checked) => {
              updateOverlay({ enableClickableRegions: checked });
              toast.success(
                checked
                  ? t('Clickable regions overlay aktif')
                  : t('Clickable regions overlay nonaktif'),
              );
            }}
          />
        </div>
      </div>
    </div>
  );
}
