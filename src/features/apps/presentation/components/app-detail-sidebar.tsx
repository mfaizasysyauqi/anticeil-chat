import { Users, ShieldCheck, ExternalLink } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { useTranslation } from '@/core/i18n/index';
import { sanitizeHref } from '@/shared/utils/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import type { AppLinkItem } from '@/features/apps/presentation/hooks/use-app-detail';

export interface AppDetailSidebarProps {
  currentApp: VoiceAppDefinition;
  colonyCountLabel: string;
  categoryLabel: string;
  appLinks: AppLinkItem[];
}

export function AppDetailSidebar({
  currentApp,
  colonyCountLabel,
  categoryLabel,
  appLinks,
}: AppDetailSidebarProps) {
  const { t } = useTranslation();
  return (
    <div className="hidden lg:block space-y-6 lg:border-l lg:border-border/60 lg:pl-6">
      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
          {t('Jumlah Colony')}
        </span>
        <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
          <Users className="w-4 h-4 text-muted-foreground" />
          <span>{colonyCountLabel}</span>
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
          {t('Kategori')}
        </span>
        <div className="flex items-center gap-1.5 flex-wrap">
          <Badge variant="secondary" className="text-xs font-medium px-2.5 py-1">
            {categoryLabel}
          </Badge>
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
          {t('Bahasa yang Didukung')}
        </span>
        <p className="text-sm text-foreground/90 font-medium">
          {currentApp.supportedLanguages?.join(', ') || t('Bahasa Indonesia, English (US)')}
        </p>
      </div>

      <div className="space-y-1.5">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
          {t('Pengembang')}
        </span>
        <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <span>{t(currentApp.developer)}</span>
          <span title={t('Verified Creator')}>
            <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
          </span>
        </div>
      </div>

      {appLinks.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-border/40">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
            {t('Tautan')}
          </span>
          <div className="space-y-1.5 text-xs">
            {appLinks.map((item) => {
              const LinkIcon = item.icon;
              return (
                <a
                  key={item.label}
                  href={sanitizeHref(item.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                >
                  <LinkIcon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                  <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                </a>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
