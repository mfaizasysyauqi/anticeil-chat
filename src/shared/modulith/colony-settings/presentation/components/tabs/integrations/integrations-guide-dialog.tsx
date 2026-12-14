import { Copy, BookOpen } from 'lucide-react';
import { SettingsButton, SettingsCard } from '@/shared/ui/settings-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/shared/ui/dialog';
import { copyText } from '@/shared/modulith/colony-settings/presentation/components/tabs/integrations/integrations-shared.ts';
import type { TranslateFn } from '@/shared/modulith/colony-settings/presentation/components/tabs/integrations/integrations-shared.ts';

export function IntegrationsGuideDialog({
  isOpen,
  onOpenChange,
  sampleWebhookUrl,
  t,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  sampleWebhookUrl?: string;
  t: TranslateFn;
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://anticeil.com';
  const endpointUrl = sampleWebhookUrl
    ? sampleWebhookUrl.startsWith('http')
      ? sampleWebhookUrl
      : `${origin}${sampleWebhookUrl}`
    : `${origin}/api/v1/webhooks/<webhookId>/<token>`;

  const curlSnippet = `curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "username": "DeployBot",
    "content": "Build produksi selesai tanpa galat.",
    "embeds": [{ "title": "Release v2.4", "description": "Semua unit test lolos." }]
  }'`;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="lg" className="max-h-[88vh] overflow-y-auto bg-background border border-border text-foreground custom-scrollbar">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <BookOpen className="size-4 text-primary" />
            <span>{t('Panduan Mengelola Integrasi Colony')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Referensi resmi arsitektur webhook, cross-post saluran pengumuman, sinkronisasi kreator Twitch/YouTube, dan kontrol izin bot.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          <SettingsCard padding="sm" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-foreground">{t('1. Webhook HTTP Masuk & Rotasi Token')}</span>
              <SettingsButton
                size="xs"
                variant="outline"
                onClick={() => copyText(curlSnippet, t('Contoh cURL webhook berhasil disalin!'))}
              >
                <Copy className="size-3" />
                <span>{t('Salin cURL')}</span>
              </SettingsButton>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {t('Kirim permintaan POST berformat JSON dengan field content, username, dan opsional embeds. Gunakan tombol Buat Ulang Token bila URL bocor — URL lama langsung ditolak.')}
            </p>
            <pre className="p-2.5 rounded-lg bg-muted/50 border border-border text-2xs font-mono overflow-x-auto text-foreground">
              {curlSnippet}
            </pre>
          </SettingsCard>

          <SettingsCard padding="sm" className="space-y-1.5">
            <span className="font-bold text-foreground block">{t('2. Saluran yang Diikuti (Penerusan Pengumuman)')}</span>
            <p className="text-muted-foreground leading-relaxed">
              {t('Setiap pesan atau webhook baru yang dikirim pada saluran pengumuman sumber otomatis diteruskan ke seluruh saluran tujuan yang aktif mengikuti, lengkap dengan penanda sumber asal dan pelacakan anti-loop.')}
            </p>
          </SettingsCard>

          <SettingsCard padding="sm" className="space-y-1.5">
            <span className="font-bold text-foreground block">{t('3. Sinkronisasi Peran Kreator Twitch & YouTube')}</span>
            <p className="text-muted-foreground leading-relaxed">
              {t('Hubungkan kanal Twitch atau YouTube Anda lalu pilih Peran Colony target (atau buat otomatis). Sistem memindai akun aplikasi milik anggota di Pengaturan Pengguna -> Hubungkan Aplikasi dan menetapkan peran serta menyinkronkan emote Twitch yang valid.')}
            </p>
          </SettingsCard>

          <SettingsCard padding="sm" className="space-y-1.5">
            <span className="font-bold text-foreground block">{t('4. Bot, App Directory & Ruang Lingkup Saluran')}</span>
            <p className="text-muted-foreground leading-relaxed">
              {t('Pasang bot melalui App Directory di sidebar, lalu klik Kelola untuk mengaktifkan/menjeda bot, mengatur hak akses granular, dan membatasi perintah slash ke saluran tertentu saja.')}
            </p>
          </SettingsCard>
        </div>

        <DialogFooter>
          <SettingsButton variant="primary" onClick={() => onOpenChange(false)}>
            {t('Mengerti')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── 2. Create / Edit Webhook Dialog ─────────────────────────────────────────
