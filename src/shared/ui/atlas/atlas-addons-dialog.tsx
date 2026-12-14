import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AudioLines, KeyRound, NotebookPen, Plug, Search, Sparkles, X, Zap } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { PlatformLogo } from '@/shared/ui/platform-logo';
import { AiCreditsPanel } from '@/shared/ui/atlas/ai-credits-dialog.tsx';
import { AtlasByokPanel } from '@/shared/ui/atlas/atlas-byok-panel.tsx';
import { AtlasVoicePanel } from '@/shared/ui/atlas/atlas-voice-panel.tsx';
import { NotetakerPanel } from '@/features/notetaker';
import { cn } from '@/shared/utils/index';
import type { AiCreditsStatus } from '@/shared/api/atlas-agent/ai-credits-service';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';

interface ConnectorApp {
  id: string;
  name: string;
  desc: string;
  category: 'Developer';
  icon: ReactNode;
}

const CONNECTOR_APPS: ConnectorApp[] = [
  {
    id: 'github',
    name: 'GitHub',
    desc: 'Cari kode, issue, dan pull request di repositori Anda melalui GitHub OAuth.',
    category: 'Developer',
    icon: <PlatformLogo platformId="github" className="size-5 text-foreground" />,
  },
];

export function AtlasAddonsDialog({
  section,
  onSectionChange,
  onBack,
  creditsStatus,
  connectedApps,
  connectingAppId,
  githubAccount,
  onToggleConnector,
}: AtlasAddonsDialogProps) {
  const { t } = useTranslation();
  const [appSearch, setAppSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | 'Developer'>('Semua');

  const navItems: AtlasAddonsNavItem[] = [
    {
      id: 'connectors',
      label: t('Connect Apps'),
      icon: <Plug className="size-3.5 shrink-0" />,
      badge: connectedApps.length > 0 ? connectedApps.length : undefined,
    },
    {
      id: 'notetaker',
      label: t('Atlas Notetaker'),
      icon: <NotebookPen className="size-3.5 shrink-0" />,
    },
    {
      id: 'voice',
      label: t('Suara Atlas'),
      icon: <AudioLines className="size-3.5 shrink-0" />,
    },
    {
      id: 'byok',
      label: t('API Key Sendiri (BYOK)'),
      icon: <KeyRound className="size-3.5 shrink-0" />,
    },
    {
      id: 'ai-credits',
      label: t('Kredit AI & Saldo Dew'),
      icon: <Zap className="size-3.5 shrink-0" />,
      badge: creditsStatus && !creditsStatus.isUnlimited ? creditsStatus.remainingToday : undefined,
    },
  ];

  const filteredConnectors = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return CONNECTOR_APPS.filter((app) => {
      const catMatch = selectedCategory === 'Semua' || app.category === selectedCategory;
      const qMatch = !q || app.name.toLowerCase().includes(q) || app.desc.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [appSearch, selectedCategory]);

  const connectorsContent = (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-foreground">{t('Connect Apps')}</h2>
          <p className="text-xs text-muted-foreground">
            {t('Hubungkan aplikasi eksternal agar Atlas dapat mencari dan membantu pekerjaan Anda.')}
          </p>
        </div>
        <span className="text-xs font-medium text-muted-foreground shrink-0">
          {t('{{count}} terhubung', { count: connectedApps.length })}
        </span>
      </div>

      <div className="relative">
        <Search className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <Input
          value={appSearch}
          onChange={(e) => setAppSearch(e.target.value)}
          placeholder={t('Cari aplikasi konektor...')}
          className="pl-8 h-9 text-xs bg-muted/40"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {(['Semua', 'Developer'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={cn(
              'px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer border',
              selectedCategory === cat
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground',
            )}
          >
            {t(cat)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3">
        {filteredConnectors.map((app) => {
          const isConnected = connectedApps.includes(app.id);
          const isBusy = connectingAppId === app.id;
          const subtitle =
            isConnected && app.id === 'github' && githubAccount?.login
              ? t('Terhubung via OAuth sebagai @{{login}}', { login: githubAccount.login })
              : t(app.desc);
          return (
            <div
              key={app.id}
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-card/60 hover:bg-card transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-10 rounded-lg bg-muted/60 border border-border/60 flex items-center justify-center shrink-0">
                  {app.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-foreground truncate">{app.name}</span>
                    {isConnected && (
                      <span className="inline-flex items-center gap-1 text-xss font-medium px-1.5 py-0.5 rounded-full bg-success/15 text-success-text border border-success/30">
                        <span className="size-1.5 rounded-full bg-success" />
                        {t('OAuth Aktif')}
                      </span>
                    )}
                  </div>
                  <div className="text-2xs text-muted-foreground line-clamp-1">{subtitle}</div>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={isBusy}
                variant={isConnected ? 'secondary' : 'outline'}
                onClick={() => onToggleConnector(app.id)}
                className="h-8 px-3 text-xs shrink-0 cursor-pointer"
              >
                {isBusy ? t('Menyambung...') : isConnected ? t('Putuskan') : t('Connect OAuth')}
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );

  const sectionContent =
    section === 'notetaker' ? (
      <NotetakerPanel />
    ) : section === 'voice' ? (
      <AtlasVoicePanel />
    ) : section === 'byok' ? (
      <AtlasByokPanel />
    ) : section === 'ai-credits' ? (
      <AiCreditsPanel status={creditsStatus} />
    ) : (
      connectorsContent
    );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onBack();
      }}
    >
      <DialogContent size="lg" showCloseButton={false} className="gap-0">
        <header className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border/60 px-4 sm:px-5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
            <Sparkles className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-sm font-semibold leading-tight truncate">
              {t('Atlas Add-Ons')}
            </DialogTitle>
            <DialogDescription className="text-[11px] leading-tight truncate">
              {t('Kelola konektor, notetaker, suara, BYOK, kredit AI, dan saldo Dew Atlas.')}
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onBack}
            aria-label={t('Tutup')}
            title={t('Tutup')}
            className="cursor-pointer shrink-0"
          >
            <X className="size-4" />
          </Button>
        </header>

        <div
          role="tablist"
          aria-label={t('Atlas Add-Ons')}
          className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-border/60 px-3 py-2 custom-scrollbar"
        >
          {navItems.map((item) => {
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSectionChange(item.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0',
                  isActive
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-muted/40 text-muted-foreground border-border hover:text-foreground',
                )}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <Badge
                    variant="secondary"
                    className={cn(
                      'text-xss px-1.5 py-0 h-4 shrink-0',
                      isActive && 'bg-primary-foreground/20 text-primary-foreground',
                    )}
                  >
                    {item.badge}
                  </Badge>
                )}
              </button>
            );
          })}
        </div>

        <div
          className={cn(
            'min-h-0 flex-1',
            section === 'notetaker'
              ? 'flex flex-col overflow-hidden'
              : 'overflow-y-auto p-4 sm:p-6 custom-scrollbar',
          )}
        >
          {section === 'notetaker' ? (
            sectionContent
          ) : (
            <div className="mx-auto w-full max-w-3xl">{sectionContent}</div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface AtlasAddonsNavItem {
  id: AtlasAddonsSection;
  label: string;
  icon: ReactNode;
  badge?: string | number;
}

export interface AtlasAddonsDialogProps {
  section: AtlasAddonsSection;
  onSectionChange: (section: AtlasAddonsSection) => void;
  onBack: () => void;
  creditsStatus?: AiCreditsStatus;
  connectedApps: string[];
  connectingAppId?: string | null;
  githubAccount?: { login?: string | null; avatarUrl?: string | null } | null;
  onToggleConnector: (appId: string) => void;
}
