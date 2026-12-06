import React from 'react';
import { X, Gift } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { LAYOUT_DIALOG_SPACING } from '@/lib/layout-constants';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/lib/utils';

export interface SendGiftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSendGift: (type: 'nectar' | 'pollen' | 'royal' | 'nitro' | 'nitro_basic') => void;
}

export function SendGiftDialog({
  open,
  onOpenChange,
  onSendGift,
}: SendGiftDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        showCloseButton={false}
        className="overflow-hidden bg-card border-0 sm:border border-border flex flex-col md:flex-col rounded-none sm:rounded-2xl shadow-2xl z-[80] select-none max-h-[90vh]"
        overlayClassName="z-[80]"
      >
        {/* Header (Template Dialog Besar) */}
        <div className={cn(LAYOUT_DIALOG_SPACING.HEADER_CONTAINER, 'w-full bg-card/95 border-b border-border/70')}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0 shadow-2xs">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2 truncate">
                <span>{t('Send a Gift')}</span>
              </DialogTitle>
              <p className="text-[11px] text-muted-foreground truncate">
                {t('Kirim hadiah langganan ke teman dan komunitas dengan pembayaran instan')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="size-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors cursor-pointer shrink-0"
            title={t('Tutup')}
            aria-label={t('Tutup')}
          >
            <X className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>

        {/* Scrollable Body (Template Dialog Besar) */}
        <div className={cn(LAYOUT_DIALOG_SPACING.BODY_PADDING, 'space-y-5 flex-1 min-h-0 w-full overflow-y-auto custom-scrollbar')}>
          {/* Top Intro Banner */}
          <div className="relative p-3 sm:p-4 rounded-xl bg-gradient-to-r from-primary/10 via-accent/30 to-background border border-primary/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-hidden">
            <div className="flex items-center gap-3 relative z-10">
              <div className="size-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary text-base shrink-0">
                🎁
              </div>
              <div>
                <h4 className="text-xs font-bold text-foreground">{t('Beri Kejutan Spesial untuk Teman Anda')}</h4>
                <p className="text-[11px] text-muted-foreground">
                  {t('Pilih paket hadiah di bawah ini. Kode voucher instan akan digenerate otomatis setelah pembayaran selesai.')}
                </p>
              </div>
            </div>
            <div className="text-[10px] text-muted-foreground font-semibold px-2.5 py-1 rounded-md bg-muted/50 border border-border/60 shrink-0">
              {t('🔒 QRIS • GoPay • Virtual Account')}
            </div>
          </div>

          {/* 3-Column Plan Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5 items-stretch">
            {/* 1. POLLEN CARD (BASIC) */}
            <div className="relative rounded-2xl bg-card border border-border/80 hover:border-tier-pollen/50 p-4 sm:p-5 flex flex-col justify-between transition-all group shadow-xs hover:shadow-md">
              <div className="space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-base sm:text-lg font-black tracking-wide text-tier-pollen-text">
                      {t('POLLEN 🌼')}
                    </h3>
                    <div className="mt-1">
                      <span className="text-lg font-black text-foreground">
                        {t('IDR 29,000')}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t('/bulan')}
                      </span>
                    </div>
                    <span className="text-[10px] text-muted-foreground block mt-0.5">
                      {t('IDR 290,000/tahun')}
                    </span>
                  </div>
                  <div className="size-10 rounded-xl bg-tier-pollen/10 border border-tier-pollen/20 flex items-center justify-center text-xl shadow-2xs">
                    🌼
                  </div>
                </div>

                <div className="w-full h-px bg-border/60" />

                <div className="space-y-2 text-xs text-foreground/80">
                  <div className="flex items-center gap-2">
                    <span className="text-tier-pollen-text font-black">↑</span>
                    <span>{t('Upload file hingga 50MB & HD 720p 60fps')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>😊</span>
                    <span>{t('Custom emoji di mana saja')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>💥</span>
                    <span>{t('Super Reactions tanpa batas')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>🛡️</span>
                    <span>{t('Badge profil spesial Pollen')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>⚡</span>
                    <span>{t('100 Kredit AI Atlas / hari')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>🎙️</span>
                    <span>{t('Warm-up Unlimited + 3 suara Kokoro (+150 Dew)')}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSendGift('pollen')}
                className="mt-6 w-full py-2.5 rounded-xl bg-tier-pollen hover:opacity-90 text-tier-pollen-foreground font-bold text-xs transition-all shadow-xs active:scale-95 cursor-pointer"
              >
                {t('Kirim Hadiah Pollen')}
              </button>
            </div>

            {/* 2. NECTAR CARD (POPULAR) */}
            <div className="relative rounded-2xl bg-card border-2 border-primary hover:border-primary/90 p-4 sm:p-5 flex flex-col justify-between transition-all group shadow-md hover:shadow-lg">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-tier-nectar to-tier-nectar-end text-[9px] font-black uppercase tracking-wider text-tier-nectar-foreground shadow-md">
                {t('POPULAR')}
              </div>

              <div className="space-y-4">
                <div className="flex items-start justify-between pt-1">
                  <div>
                    <h3 className="text-base sm:text-lg font-black tracking-wide text-tier-nectar-text">
                      {t('NECTAR 🍯')}
                    </h3>
                    <div className="mt-1">
                      <span className="text-lg font-black text-foreground">
                        {t('IDR 85,000')}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t('/bulan')}
                      </span>
                    </div>
                    <span className="text-[10px] text-muted-foreground block mt-0.5">
                      {t('IDR 850,000/tahun')}
                    </span>
                  </div>
                  <div className="size-10 rounded-xl bg-gradient-to-br from-tier-nectar/20 to-tier-nectar-end/20 border border-primary/30 flex items-center justify-center text-xl shadow-2xs">
                    🚀
                  </div>
                </div>

                <div className="w-full h-px bg-border/60" />

                <div className="space-y-2 text-xs text-foreground/80">
                  <div className="flex items-center gap-2">
                    <span className="text-primary font-black">↑</span>
                    <span>{t('Kapasitas upload file 1GB')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>😊</span>
                    <span>{t('Custom emoji di mana saja')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>💥</span>
                    <span>{t('Super Reactions tanpa batas')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>🖵</span>
                    <span>{t('Streaming video kualitas HD 4K 60fps')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>💎</span>
                    <span>{t('2 Free Colony Boosts')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>👤</span>
                    <span>{t('Custom banner & avatar profil')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>⚡</span>
                    <span>{t('500 Kredit AI / hari + Model Pro (120B)')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>🎙️</span>
                    <span>{t('Full suara Kokoro +500 Dew (diskon 15%)')}</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-muted/40 border border-border/50 flex items-center gap-2.5">
                  <div className="size-7 rounded-lg bg-success/20 border border-success/40 flex items-center justify-center text-sm shrink-0">
                    🔮
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-foreground block">
                      {t('Free Reward Choice')}
                    </span>
                    <span className="text-[9px] text-muted-foreground">
                      {t('3 pilihan bonus tersedia')}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSendGift('nectar')}
                className="mt-6 w-full py-2.5 rounded-xl bg-gradient-to-r from-tier-nectar to-tier-nectar-end hover:opacity-95 text-tier-nectar-foreground font-bold text-xs transition-all shadow-md active:scale-95 cursor-pointer"
              >
                {t('Kirim Hadiah Nectar')}
              </button>
            </div>

            {/* 3. ROYAL CARD (ENTERPRISE) */}
            <div className="relative rounded-2xl bg-card border border-tier-royal/40 hover:border-tier-royal p-4 sm:p-5 flex flex-col justify-between transition-all group shadow-xs hover:shadow-md">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-tier-royal to-tier-pollen text-[9px] font-black uppercase tracking-wider text-tier-royal-foreground shadow-md flex items-center gap-1">
                <span>👑</span>
                <span>{t('ROYAL ENTERPRISE')}</span>
              </div>

              <div className="space-y-4">
                <div className="flex items-start justify-between pt-1">
                  <div>
                    <h3 className="text-base sm:text-lg font-black tracking-wide text-tier-royal-text">
                      {t('ROYAL 👑')}
                    </h3>
                    <div className="mt-1">
                      <span className="text-lg font-black text-foreground">
                        {t('IDR 499,000')}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t('/bulan')}
                      </span>
                    </div>
                    <span className="text-[10px] text-tier-royal-text font-medium block mt-0.5">
                      {t('Sovereign Colony Tier')}
                    </span>
                  </div>
                  <div className="size-10 rounded-xl bg-tier-royal/15 border border-tier-royal/30 flex items-center justify-center text-xl shadow-2xs">
                    👑
                  </div>
                </div>

                <div className="w-full h-px bg-border/60" />

                <div className="space-y-2 text-xs text-foreground/80">
                  <div className="flex items-center gap-2">
                    <span className="text-tier-royal-text font-black">★</span>
                    <span>{t('Corporate SSO & JIT Domain')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-tier-royal-text font-black">↑</span>
                    <span>{t('Upload file tanpa batas & Streaming 4K 60fps')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>💎</span>
                    <span>{t('10 Free Colony Boosts')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>📋</span>
                    <span>{t('Retensi audit log 365 hari')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>⚡</span>
                    <span>{t('Kredit AI Unlimited, Model Pro & SLA 99.9%')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>🎙️</span>
                    <span>{t('Custom Voice Cloning (2 slot) & +2.500 Dew')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span>👑</span>
                    <span>{t('Badge profil Sovereign Crown')}</span>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-tier-royal/10 border border-tier-royal/25 flex items-center gap-2.5">
                  <div className="size-7 rounded-lg bg-tier-royal/20 border border-tier-royal/30 flex items-center justify-center text-sm shrink-0">
                    🏛️
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-tier-royal-text block">
                      {t('Sovereign Team Access')}
                    </span>
                    <span className="text-[9px] text-muted-foreground">
                      {t('Full domain capture & SSO')}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSendGift('royal')}
                className="mt-6 w-full py-2.5 rounded-xl bg-gradient-to-r from-tier-royal to-tier-pollen hover:opacity-95 text-tier-royal-foreground font-black text-xs transition-all shadow-md active:scale-95 cursor-pointer"
              >
                {t('Kirim Hadiah Royal 👑')}
              </button>
            </div>
          </div>

          {/* Bottom Patron Badge & Guarantee Footer */}
          <div className="p-3 sm:p-3.5 rounded-xl bg-muted/40 border border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="size-7 rounded-lg bg-info/20 border border-info/40 flex items-center justify-center text-sm shrink-0">
                🎁
              </div>
              <span className="text-xs text-foreground/90 font-medium">
                {t('1 hadiah lagi untuk membuka Badge Patron Komunitas!')}
              </span>
            </div>

            <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <span>{t('🔒 Pembayaran Resmi & Terverifikasi')}</span>
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
