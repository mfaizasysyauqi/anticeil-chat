import React, { useState, useEffect } from 'react';
import {
  ChevronRight,
  Layers,
  BellRing,
  RotateCcw,
  Bug,
  Loader2,
  CheckCircle2,
  Monitor,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import {
  userSettingsApi,
  DEFAULT_USER_SETTINGS,
} from '../../../api/user-settings-api';
import {
  desktopOverlayBridge,
  dispatchOverlayCommand,
  formatKeyboardEventToKeybind,
  overlayApi,
  useOverlaySettings,
  type OverlayReportItem,
} from '@/features/overlay';
import { OverlayVoiceWidgetSection } from './overlay-voice-widget-section';

export interface GameOverlaySubtabProps {
  currentUser?: any;
  currentUserName?: string;
}

const REPORT_CATEGORIES = [
  { value: 'visibility', label: 'Overlay tidak muncul atau tertutup game' },
  { value: 'keybind', label: 'Shortcut keyboard tidak merespons' },
  { value: 'voice_widget', label: 'Widget Suara / audio tidak sinkron' },
  { value: 'performance', label: 'Lag / FPS drop atau grafis berkedip' },
  { value: 'other', label: 'Masalah lainnya' },
];

export function GameOverlaySubtab({
  currentUser,
  currentUserName,
}: GameOverlaySubtabProps = {}) {
  const { t } = useTranslation();
  const { overlay, updateOverlay } = useOverlaySettings(true);

  const [isEditingOverlayKeybind, setIsEditingOverlayKeybind] = useState(false);
  const [tempOverlayKeybind, setTempOverlayKeybind] = useState(
    overlay.overlayLockKeybind || DEFAULT_USER_SETTINGS.overlay.overlayLockKeybind,
  );
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [reportCategory, setReportCategory] = useState('visibility');
  const [reportTitle, setReportTitle] = useState('');
  const [reportDesc, setReportDesc] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportsHistory, setReportsHistory] = useState<OverlayReportItem[]>([]);

  const isDesktop = desktopOverlayBridge.isDesktopRuntime();
  const opacity = Math.min(100, Math.max(55, Number(overlay.overlayOpacity) || 92));

  useEffect(() => {
    let active = true;
    void userSettingsApi.getSettings().then((s) => {
      if (active && s?.overlay?.overlayLockKeybind) {
        setTempOverlayKeybind(s.overlay.overlayLockKeybind);
      }
    });
    void overlayApi.getReports().then((list) => {
      if (active) setReportsHistory(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleResetOverlayWidgets = () => {
    updateOverlay({
      widgetVoice: true,
      widgetQuickActions: true,
      widgetNotifications: true,
      widgetChat: true,
      widgetActivity: true,
      widgetVideo: true,
      widgetStreams: true,
      overlayOpacity: 92,
      widgetPositions: {},
    });
    toast.success(t('Tata letak widget overlay dikembalikan ke default!'));
  };

  const handleKeybindCapture = (e: React.KeyboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      setIsEditingOverlayKeybind(false);
      return;
    }
    const formatted = formatKeyboardEventToKeybind(e.nativeEvent);
    if (formatted) {
      setTempOverlayKeybind(formatted);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportDesc.trim()) {
      toast.error(t('Jelaskan masalah overlay yang Anda alami terlebih dahulu.'));
      return;
    }
    setIsSubmittingReport(true);
    try {
      const diagnostics = includeDiagnostics
        ? {
            runtime: isDesktop ? 'tauri-desktop' : 'web',
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
            enableOverlay: overlay.enableOverlay,
            enableLegacyOverlay: overlay.enableLegacyOverlay,
            overlayLockKeybind: overlay.overlayLockKeybind,
            enableClickableRegions: overlay.enableClickableRegions,
            viewport:
              typeof window !== 'undefined'
                ? `${window.innerWidth}x${window.innerHeight}`
                : 'unknown',
          }
        : {};

      const res = await overlayApi.submitReport({
        category: reportCategory,
        title:
          reportTitle.trim() ||
          t(REPORT_CATEGORIES.find((c) => c.value === reportCategory)?.label || 'Masalah Overlay'),
        description: reportDesc.trim(),
        diagnostics,
      });

      if (res?.report) {
        setReportsHistory((prev) => [res.report!, ...prev]);
        toast.success(
          t('Laporan terkirim (#{{id}}). Tim kami akan meninjaunya!', { id: res.report.id }),
        );
      } else {
        toast.success(t('Terima kasih! Laporan masalah overlay telah dikirim ke tim pengembang.'));
      }
      setReportTitle('');
      setReportDesc('');
      setIsReportDialogOpen(false);
    } catch {
      toast.error(t('Gagal mengirim laporan masalah overlay. Coba lagi sebentar.'));
    } finally {
      setIsSubmittingReport(false);
    }
  };

  return (
    <div className="space-y-8 divide-y divide-border/50">
      {/* SUB-SECTION 1: OVERVIEW */}
      <div id="overlay-overview" className="scroll-mt-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              {t('App Overlay')}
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
              <BellRing className="w-3.5 h-3.5 text-primary" />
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
              <Layers className="w-3.5 h-3.5" />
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
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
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
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>

        {/* Optional Desktop Always-On-Top toggle when running inside Tauri Desktop */}
        {isDesktop && (
          <div className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-card hover:border-border transition-colors">
            <div className="space-y-1 pr-4">
              <div className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Monitor className="w-4 h-4 text-primary" />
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
              onClick={() => setIsReportDialogOpen(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs px-5 h-9 rounded-lg font-semibold shrink-0 cursor-pointer self-start sm:self-auto"
            >
              {t('Report')}
            </Button>
          </div>

          {reportsHistory.length > 0 && (
            <div className="pt-2 border-t border-border/50 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('Riwayat Laporan Anda')} ({reportsHistory.length})
              </div>
              <div className="space-y-1 max-h-28 overflow-y-auto custom-scrollbar">
                {reportsHistory.slice(0, 3).map((rep) => (
                  <div
                    key={rep.id}
                    className="flex items-center justify-between gap-2 text-[11px] bg-muted/40 rounded-lg px-2.5 py-1.5"
                  >
                    <span className="truncate font-medium text-foreground">
                      <span className="font-mono text-primary mr-1.5">#{rep.id}</span>
                      {rep.title}
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-success/15 text-success-text text-[10px] font-bold uppercase shrink-0">
                      <CheckCircle2 className="w-2.5 h-2.5" />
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
              <div className="text-[11px] text-muted-foreground">
                {t('Tekan shortcut ini kapan saja untuk membuka atau mengunci Overlay HUD.')}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              {isEditingOverlayKeybind ? (
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <div
                    tabIndex={0}
                    data-overlay-keybind-capture="true"
                    onKeyDown={handleKeybindCapture}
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
                      setTempOverlayKeybind(DEFAULT_USER_SETTINGS.overlay.overlayLockKeybind)
                    }
                    className="h-8 w-8 cursor-pointer"
                    title={t('Reset Default')}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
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
                      setIsEditingOverlayKeybind(false);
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
                      setTempOverlayKeybind(overlay.overlayLockKeybind);
                      setIsEditingOverlayKeybind(true);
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
              <div className="text-[11px] text-muted-foreground">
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
              <div className="text-[11px] text-muted-foreground">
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

      {/* SUB-SECTION 2: WIDGETS */}
      <div id="overlay-widgets" className="scroll-mt-6 space-y-4 pt-6">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Widgets')}
          </h2>
          <div className="text-xs text-muted-foreground mt-1">
            {t('Choose what shows up in your overlay.')}
          </div>
        </div>

        {/* 7 Switches */}
        <div className="space-y-4">
          {[
            {
              id: 'voice',
              key: 'widgetVoice' as const,
              label: t('Voice'),
              desc: t("Who's talking in your call"),
            },
            {
              id: 'quick-actions',
              key: 'widgetQuickActions' as const,
              label: t('Quick Actions'),
              desc: t('Mute, deafen and more'),
            },
            {
              id: 'notifications',
              key: 'widgetNotifications' as const,
              label: t('Notifications'),
              desc: t('Messages, calls and invites'),
            },
            {
              id: 'chat',
              key: 'widgetChat' as const,
              label: t('Chat'),
              desc: t('Chat without leaving your game'),
            },
            {
              id: 'activity',
              key: 'widgetActivity' as const,
              label: t('Activity'),
              desc: t('What friends are playing'),
            },
            {
              id: 'video',
              key: 'widgetVideo' as const,
              label: t('Video'),
              desc: t('Cameras in your call'),
            },
            {
              id: 'streams',
              key: 'widgetStreams' as const,
              label: t('Streams'),
              desc: t('Streams in your call'),
            },
          ].map((w, idx) => (
            <div
              key={w.id}
              className={cn(
                'flex items-center justify-between gap-4 py-2',
                idx < 6 && 'border-b border-border/40',
              )}
            >
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-foreground">
                  {w.label}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {w.desc}
                </div>
              </div>
              <Switch
                checked={overlay[w.key]}
                onCheckedChange={(checked) => {
                  updateOverlay({ [w.key]: checked });
                  toast.success(
                    checked
                      ? t('Widget {{label}} diaktifkan', { label: w.label })
                      : t('Widget {{label}} dinonaktifkan', { label: w.label }),
                  );
                }}
              />
            </div>
          ))}
        </div>

        {/* Reset Default Layout Row */}
        <div className="flex items-center justify-between pt-4 border-t border-border/40">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-foreground">
              {t('Reset Default Layout')}
            </span>
            <p className="text-[11px] text-muted-foreground">
              {t('Kembalikan posisi widget yang digeser, transparansi, dan visibilitas ke bawaan.')}
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleResetOverlayWidgets}
            className="bg-muted hover:bg-accent text-foreground text-xs px-5 h-9 rounded-lg font-semibold cursor-pointer shrink-0"
          >
            {t('Reset')}
          </Button>
        </div>
      </div>

      {/* SUB-SECTION 3: VOICE WIDGET */}
      <OverlayVoiceWidgetSection
        overlayAvatarSize={overlay.overlayAvatarSize}
        setOverlayAvatarSize={(val) => updateOverlay({ overlayAvatarSize: val })}
        overlayDisplayNames={overlay.overlayDisplayNames}
        setOverlayDisplayNames={(val) =>
          updateOverlay({ overlayDisplayNames: val })
        }
        overlayDisplayUsers={overlay.overlayDisplayUsers}
        setOverlayDisplayUsers={(val) =>
          updateOverlay({ overlayDisplayUsers: val })
        }
        isVoiceWidgetPinned={overlay.isVoiceWidgetPinned}
        setIsVoiceWidgetPinned={(val) =>
          updateOverlay({
            isVoiceWidgetPinned:
              typeof val === 'function'
                ? val(overlay.isVoiceWidgetPinned)
                : val,
          })
        }
        t={t}
        currentUser={currentUser}
        currentUserName={currentUserName}
      />

      {/* SUB-SECTION 4: NOTIFICATIONS */}
      <div id="overlay-notifications" className="scroll-mt-6 space-y-4 pt-6">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Notifications')}
          </h2>
          <div className="text-xs text-muted-foreground mt-1">
            {t('Manage how and when overlay notifications show up.')}
          </div>
        </div>

        <div className="space-y-4">
          {[
            {
              id: 'messages',
              key: 'overlayNotifMessages' as const,
              label: t('Messages'),
              desc: t('Show text messages from open channels and DMs.'),
            },
            {
              id: 'welcome',
              key: 'overlayNotifWelcome' as const,
              label: t('Welcome Messages'),
              desc: t('Notifies you when someone joins the colony.'),
            },
            {
              id: 'go-live',
              key: 'overlayNotifGoLive' as const,
              label: t('Go Live'),
              desc: t('Notifies you when a friend starts streaming.'),
            },
            {
              id: 'game-activity',
              key: 'overlayNotifGameActivity' as const,
              label: t('Game Activity'),
              desc: t(
                'Shows friends who are currently playing, or have recently played the game you’re currently playing.',
              ),
            },
            {
              id: 'now-playing',
              key: 'overlayNotifNowPlaying' as const,
              label: t('Now Playing'),
              desc: t(
                'Notifies you when a friend starts playing the game you are currently playing.',
              ),
            },
          ].map((n, idx) => (
            <div
              key={n.id}
              className={cn(
                'flex items-center justify-between gap-4 py-2',
                idx < 4 && 'border-b border-border/40',
              )}
            >
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-foreground">
                  {n.label}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {n.desc}
                </div>
              </div>
              <Switch
                checked={overlay[n.key]}
                onCheckedChange={(checked) => {
                  updateOverlay({ [n.key]: checked });
                  toast.success(
                    checked
                      ? t('Notifikasi overlay {{label}} diaktifkan', { label: n.label })
                      : t('Notifikasi overlay {{label}} dinonaktifkan', { label: n.label }),
                  );
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Overlay Issue Report Modal */}
      <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
        <DialogContent className="sm:max-w-md z-[80]" overlayClassName="z-[79]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Bug className="w-4 h-4 text-primary" />
              <span>{t('Report a Problem')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              {t('Laporkan kendala Overlay Aplikasi agar tercatat langsung ke tiket tim pengembang.')}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitReport} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                {t('Kategori Masalah')}
              </label>
              <Select value={reportCategory} onValueChange={setReportCategory}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[90]">
                  {REPORT_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value} className="text-xs">
                      {t(c.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                {t('Judul Singkat')}
              </label>
              <Input
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder={t('Contoh: Overlay chat tidak terbuka saat tekan shortcut')}
                className="h-9 text-xs"
                maxLength={140}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                {t('Detail Masalah')}
              </label>
              <textarea
                rows={3}
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
                placeholder={t('Ceritakan langkah yang terjadi, nama game/aplikasi, dan gejala yang muncul...')}
                className="w-full rounded-lg border border-border bg-background p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary resize-none"
                required
              />
            </div>

            <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-muted/40 border border-border/60 text-xs cursor-pointer">
              <span className="text-muted-foreground">
                {t('Sertakan log konfigurasi Overlay & perangkat untuk membantu investigasi')}
              </span>
              <Switch
                checked={includeDiagnostics}
                onCheckedChange={setIncludeDiagnostics}
              />
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsReportDialogOpen(false)}
                className="text-xs cursor-pointer"
              >
                {t('Batal')}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmittingReport || !reportDesc.trim()}
                className="text-xs font-semibold gap-1.5 cursor-pointer"
              >
                {isSubmittingReport && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{t('Kirim Laporan')}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
