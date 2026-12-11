import { Gem, Check } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';

export function ColonyBoostPerkLevels() {
  const { t } = useTranslation();

  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">
          {t('Colony Level Milestones')}
        </h3>
        <span className="text-xs text-muted-foreground">
          {t('Tier perks apply to all colony members')}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* LEVEL 1 */}
        <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-info-text flex items-center gap-1.5">
                <Gem className="w-4 h-4 fill-current" />
                LEVEL 1
              </span>
              <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-info/10 text-info-text border border-info/20">
                {t('2 Boosts')}
              </span>
            </div>
            <div className="space-y-2 text-xs text-muted-foreground pt-1 border-t border-border/50">
              {[
                t('+50 custom emoji slots (100 total)'),
                t('+24 custom sticker slots (30 total)'),
                t('128 Kbps high fidelity audio'),
                t('720p 60fps Go Live streams'),
                t('Banner Profil, Sidebar & Latar Undangan kustom (gambar statis)'),
                t('Animated colony icon display'),
                t('Auto-Translate Chat real-time di hingga 2 channel'),
                t('Media colony aman & timer hapus di-pause (+90 hari setelah berakhir)'),
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 leading-tight"
                >
                  <Check className="w-3.5 h-3.5 text-info-text shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const el = document.getElementById('my-colonies-boost-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
              else toast.info(t('Pilih colony di daftar bawah untuk mengaktifkan Boost.'));
            }}
            className="w-full text-xs font-bold rounded-xl cursor-pointer"
          >
            {t('Boost Colony')}
          </Button>
        </div>

        {/* LEVEL 2 */}
        <div className="rounded-2xl border-2 border-accent-purple/40 bg-card p-5 space-y-4 shadow-md relative overflow-hidden flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-accent-purple-text flex items-center gap-1.5">
                <Gem className="w-4 h-4 fill-current" />
                LEVEL 2
              </span>
              <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-accent-purple/15 text-accent-purple-text border border-accent-purple/30">
                {t('7 Boosts')}
              </span>
            </div>
            <div className="space-y-2 text-xs text-muted-foreground pt-1 border-t border-border/50">
              {[
                t('Everything in Level 1 and...'),
                t('+50 more emoji slots (150 total)'),
                t('+30 sticker slots (60 total)'),
                t('256 Kbps studio audio quality'),
                t('1080p 60fps Go Live streams'),
                t('Banner animasi (GIF) di Profil, Sidebar & Latar Undangan'),
                t('50MB upload limit for all members'),
                t('Auto-Translate Chat real-time di semua channel Colony'),
                t('Custom role icons for members'),
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 leading-tight"
                >
                  <Check className="w-3.5 h-3.5 text-accent-purple-text shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => {
              const el = document.getElementById('my-colonies-boost-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
              else toast.info(t('Pilih colony di daftar bawah untuk mengaktifkan Boost.'));
            }}
            className="w-full bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-xl cursor-pointer shadow-xs"
          >
            {t('Boost Colony')}
          </Button>
        </div>

        {/* LEVEL 3 */}
        <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-warning-text flex items-center gap-1.5">
                <Gem className="w-4 h-4 fill-current" />
                LEVEL 3
              </span>
              <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-warning/10 text-warning-text border border-warning/20">
                {t('14 Boosts')}
              </span>
            </div>
            <div className="space-y-2 text-xs text-muted-foreground pt-1 border-t border-border/50">
              {[
                t('Everything in Level 2 and...'),
                t('+100 more emoji slots (250 total)'),
                t('+60 sticker slots (120 total)'),
                t('384 Kbps maximum audio bitrate'),
                t('Vanity invite URL (e.g. .gg/nama)'),
                t('100MB file upload limit for members'),
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 leading-tight"
                >
                  <Check className="w-3.5 h-3.5 text-warning-text shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const el = document.getElementById('my-colonies-boost-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
              else toast.info(t('Pilih colony di daftar bawah untuk mengaktifkan Boost.'));
            }}
            className="w-full text-xs font-bold rounded-xl cursor-pointer"
          >
            {t('Boost Colony')}
          </Button>
        </div>
      </div>
    </div>
  );
}
