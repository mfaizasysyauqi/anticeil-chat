import { Cable, Download, HelpCircle, Monitor, Smartphone, Users } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useTranslation } from '@/core/i18n';
import { useResponsive } from '@/core/hooks/use-responsive';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog';
import type { CopilotTargetApp } from '@/shared/api/copilot/copilot-api';

const DESKTOP_DOWNLOAD_URL = 'https://chat.anticeil.com/downloads/Anticeil-Desktop-x64.exe';

interface CopilotPlatformGuideProps {
  isTauriDesktop: boolean;
  targetApp: CopilotTargetApp;
  hasVirtualMicDetected?: boolean;
}

export function CopilotPlatformGuide({
  isTauriDesktop,
  targetApp,
  hasVirtualMicDetected,
}: CopilotPlatformGuideProps) {
  const { t } = useTranslation();
  const { isMobile } = useResponsive();
  const isColonyCall = targetApp === 'colony_voice';
  const desktopReady = isTauriDesktop && Boolean(hasVirtualMicDetected);
  const isPhone = isMobile || Capacitor.isNativePlatform();
  const showDesktopDownload = !isTauriDesktop && !isColonyCall && !isPhone;

  const summary = isColonyCall
    ? t('Di Colony: aktifkan Kirim Dub agar peserta lain mendengar suara terjemahanmu.')
    : !isTauriDesktop
      ? t('Di web/HP: dengar & transkrip jalan, tapi injeksi suara ke Meet/Zoom/Teams hanya di desktop Windows.')
      : desktopReady
        ? t('Set mic Meet/Zoom/Teams ke "CABLE Output", lalu aktifkan VMic.')
        : t('VB-Cable belum terdeteksi. Install dulu agar suara dub bisa masuk ke meeting.');

  return (
    <div className="flex items-start justify-between gap-2 text-3xs text-muted-foreground">
      <span className="flex flex-1 min-w-0 items-start gap-1 leading-snug">
        {isColonyCall ? (
          <Users className="size-3 mt-0.5 shrink-0" />
        ) : isTauriDesktop ? (
          <Monitor className="size-3 mt-0.5 shrink-0" />
        ) : (
          <Smartphone className="size-3 mt-0.5 shrink-0" />
        )}
        {summary}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        {showDesktopDownload && (
          <a
            href={DESKTOP_DOWNLOAD_URL}
            target="_blank"
            rel="noopener noreferrer"
            title={t('Unduh Anticeil Desktop untuk Windows')}
            className="h-5 px-1.5 rounded border border-border bg-background/60 text-3xs font-bold flex items-center gap-1 hover:text-foreground"
          >
            <Download className="size-3" />
            {t('Unduh Desktop')}
          </a>
        )}
        <Dialog>
          <DialogTrigger asChild>
            <button
              type="button"
              className="shrink-0 h-5 px-1.5 rounded border border-border bg-background/60 text-3xs font-bold flex items-center gap-1 cursor-pointer hover:text-foreground"
            >
              <HelpCircle className="size-3" />
              {t('Panduan')}
            </button>
          </DialogTrigger>
          <DialogContent size="sm">
            <DialogHeader>
              <DialogTitle>{t('Live Dub: Colony & aplikasi meeting')}</DialogTitle>
              <DialogDescription>
                {t('Di Colony tidak perlu desktop; untuk Meet/Zoom/Teams butuh bridge desktop.')}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 text-xs text-muted-foreground">
              <section className="space-y-1">
                <h4 className="text-2xs font-bold text-foreground flex items-center gap-1">
                  <Users className="size-3.5" />
                  {t('Di dalam Anticeil (Colony voice)')}
                </h4>
                <p>
                  {t('Tidak perlu desktop di Colony - Kirim Dub jalan di web dan HP.')}
                </p>
                <p>
                  {t('Aktifkan Kirim Dub: track mikrofonmu di room diganti suara terjemahan, jadi peserta lain mendengar hasil dub, bukan suara aslimu.')}
                </p>
              </section>

              <section className="space-y-1">
                <h4 className="text-2xs font-bold text-foreground flex items-center gap-1">
                  <Monitor className="size-3.5" />
                  {t('Aplikasi eksternal (Meet / Zoom / Teams / Discord)')}
                </h4>
                {isTauriDesktop ? (
                  <ol className="list-decimal pl-4 space-y-1.5">
                    <li>{t('Install VB-Cable di Windows, lalu restart Anticeil Chat.')}</li>
                    <li>
                      {t('Di Meet/Zoom/Teams, pilih mikrofon CABLE Output (VB-Audio Virtual Cable).')}
                    </li>
                    <li>
                      {t('Aktifkan VMic di HUD. Mic fisik otomatis dibisukan selama injeksi aktif.')}
                    </li>
                  </ol>
                ) : (
                  <>
                    <p>{t('Untuk bicara ke meeting dengan suara terjemahan, butuh app desktop Windows + VB-Cable.')}</p>
                    {!isPhone && (
                      <a
                        href={DESKTOP_DOWNLOAD_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-background/60 px-2 text-2xs font-bold text-foreground hover:border-accent-cyan"
                      >
                        <Download className="size-3.5" />
                        {t('Unduh Anticeil Desktop (Windows)')}
                      </a>
                    )}
                    <p>
                      {t('Di browser: buka meeting di tab, lalu pilih sumber "Tab" untuk menangkap suara interviewer. Suara dub hanya diputar lewat speaker.')}
                    </p>
                    <p>
                      {t('Di HP: pakai mode Warm-up atau panggilan Colony. Injeksi ke aplikasi meeting eksternal belum tersedia di mobile.')}
                    </p>
                  </>
                )}
                {isTauriDesktop && !hasVirtualMicDetected && (
                  <p className="text-2xs rounded-md border border-warning/40 bg-warning/10 px-2 py-1.5 flex items-center gap-1.5">
                    <Cable className="size-3.5 shrink-0" />
                    {t('Virtual audio cable tidak terdeteksi di perangkat ini.')}
                  </p>
                )}
              </section>
            </div>
          </DialogContent>
        </Dialog>
      </span>
    </div>
  );
}
