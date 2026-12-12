import { ShieldCheck, Edit3, ExternalLink } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { cn, sanitizeHref } from '@/shared/utils/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { resolveValidAppIcon } from '@/features/apps/presentation/components/activity-card';
import type { AppLinkItem } from '@/features/apps/presentation/hooks/use-app-detail';

export interface AppDetailOverviewProps {
  currentApp: VoiceAppDefinition;
  relatedApps: VoiceAppDefinition[];
  appLinks: AppLinkItem[];
  onSelectOtherApp: (app: VoiceAppDefinition) => void;
  onOpenEditDialog: () => void;
}

export function AppDetailOverview({
  currentApp,
  relatedApps,
  appLinks,
  onSelectOtherApp,
  onOpenEditDialog,
}: AppDetailOverviewProps) {
  const { t } = useTranslation();
  return (
    <div className="lg:col-span-2 space-y-6 sm:space-y-8 min-w-0">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Overview')}
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onOpenEditDialog}
            className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-3 h-3 text-primary" />
            <span>{t('Edit (Database)')}</span>
          </Button>
        </div>
        <div className="space-y-3 text-sm text-foreground/90 leading-relaxed font-normal bg-card/40 border border-border/50 rounded-xl p-4 sm:p-5">
          <h4 className="font-bold text-base text-foreground">
            {t('APA ITU')} {currentApp.title.toUpperCase()}?
          </h4>
          <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
            {currentApp.overviewLong || currentApp.description}
          </p>

          <h5 className="font-semibold text-sm pt-2 text-foreground">
            {t('CARA MENGGUNAKAN')}
          </h5>
          <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
            {currentApp.howToPlay || t('Klik tombol "Luncurkan" untuk mulai menggunakan secara mandiri, atau pilih "Buka di Saluran" untuk mengundang teman bermain bersama di channel suara colony Anda.')}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Akses Data & Privasi')}
        </h3>
        <div className="rounded-xl border border-border/60 bg-card/30 p-4 space-y-2">
          <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
            <ShieldCheck className="w-4 h-4 text-success-text" />
            <span>{t('Izin Akses Aplikasi Standar')}</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('Semua aplikasi di Anticeil beroperasi di lingkungan terisolasi yang aman (*secure sandbox*). Aplikasi ini terhubung langsung ke database aktif Anticeil untuk sinkronisasi data real-time.')}
          </p>
        </div>
      </div>

      {relatedApps.length > 0 && (
        <div className="space-y-3 pt-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Aktivitas Serupa Lainnya')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {relatedApps.map((rel) => {
              const RelIcon = resolveValidAppIcon(rel);
              const relCategoryLabel =
                rel.category === 'productivity'
                  ? t('Utilitas')
                  : rel.category === 'game'
                  ? t('Game')
                  : t('Hiburan');

              return (
                <div
                  key={rel.id}
                  onClick={() => onSelectOtherApp(rel)}
                  className="rounded-2xl border border-border/70 bg-card hover:border-primary/50 hover:shadow-xl transition-all duration-200 flex flex-col overflow-hidden shadow-xs group cursor-pointer"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-elevated shrink-0">
                    {rel.bannerImage ? (
                      <img
                        src={rel.bannerImage}
                        alt={rel.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        className={cn(
                          'w-full h-full flex items-center justify-center bg-gradient-to-br',
                          rel.bannerGradient || 'from-scrim/80 to-scrim'
                        )}
                      >
                        <RelIcon className="w-8 h-8 text-scrim-foreground/30" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-scrim/60 via-transparent to-transparent pointer-events-none" />
                  </div>

                  <div className="relative z-10 -mt-5 ml-3 flex items-center justify-between pr-3 pointer-events-none">
                    <div
                      className={cn(
                        'size-10 rounded-xl flex items-center justify-center shadow-md shrink-0 border-2 border-card group-hover:scale-105 transition-transform p-1.5',
                        rel.iconBg || 'bg-primary',
                        rel.iconColor || 'text-primary-foreground'
                      )}
                    >
                      <RelIcon className="w-full h-full object-contain" />
                    </div>
                  </div>

                  <div className="px-3 pt-1 pb-3 flex-1 flex flex-col justify-start">
                    <h4 className="text-xs sm:text-sm font-bold text-foreground group-hover:text-primary transition-colors truncate">
                      {rel.title}
                    </h4>
                    <span className="text-xss text-muted-foreground/80 font-medium capitalize mt-0.5">
                      {relCategoryLabel}
                    </span>
                    <p className="text-2xs text-muted-foreground line-clamp-2 leading-relaxed mt-1">
                      {rel.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {appLinks.length > 0 && (
        <div className="lg:hidden pt-4 border-t border-border/40 flex items-center justify-center gap-5 text-xs text-muted-foreground flex-wrap">
          {appLinks.map((item) => {
            const LinkIcon = item.icon;
            return (
              <a
                key={item.label}
                href={sanitizeHref(item.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 hover:text-foreground cursor-pointer transition-colors"
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-60" />
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
