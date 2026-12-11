import React, { useMemo, useState } from 'react';
import { Plus, FilePlus2, Folder, FolderPlus, FileText, Search, Plug, Check, AlertTriangle, Zap, Droplet } from 'lucide-react';
import { PlatformLogo } from '@/features/user-settings/components/platform-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import { SmallDialog } from '@/components/ui/small-dialog';
import { TwoPaneSettingsDialog, type SettingsNavGroup } from '@/components/ui/two-pane-settings-dialog';
import { DewTopupPanel } from '@/components/ui/dew-topup-dialog';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import type { AtlasProject } from '../types';
import { AiCreditsPanel } from './ai-credits-dialog';
import type { AiCreditsStatus } from '../services/ai-credits-service';

export type { AtlasProject };



interface ConnectorApp {
  id: string;
  name: string;
  desc: string;
  category: 'Developer';
  icon: React.ReactNode;
}

const CONNECTOR_APPS: ConnectorApp[] = [
  {
    id: 'github',
    name: 'GitHub',
    desc: 'Cari kode, issue, dan pull request di repositori Anda melalui GitHub OAuth.',
    category: 'Developer',
    icon: <PlatformLogo platformId="github" className="w-5 h-5 text-foreground" />,
  },
];

export interface AtlasPromptPlusMenuProps {
  onUploadFile: () => void;
  projects: AtlasProject[];
  activeProjectId: string | null;
  onSelectProject: (projectId: string | null) => void;
  onOpenCreateProject: () => void;
  onOpenManageModal: (section: 'connectors') => void;
  onOpenCreditsDialog: () => void;
  recentFiles: { name: string; size?: number }[];
  onPickRecentFile: (fileName: string) => void;
}

export function AtlasPromptPlusMenu({
  onUploadFile,
  projects,
  activeProjectId,
  onSelectProject,
  onOpenCreateProject,
  onOpenManageModal,
  onOpenCreditsDialog,
  recentFiles,
  onPickRecentFile,
}: AtlasPromptPlusMenuProps) {
  const { t } = useTranslation();
  const [fileSearch, setFileSearch] = useState('');

  const filteredFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    if (!q) return recentFiles;
    return recentFiles.filter((f) => f.name.toLowerCase().includes(q));
  }, [recentFiles, fileSearch]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-accent/60 rounded-full cursor-pointer shrink-0 mb-0.5"
          title={t('Tambah lampiran, proyek, keterampilan, atau konektor')}
          aria-label={t('Menu tambah lampiran')}
        >
          <Plus className="w-4 h-4" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="start"
        side="top"
        sideOffset={8}
        className="w-56 p-1.5 rounded-xl bg-popover text-popover-foreground border border-border shadow-xl"
      >
        <DropdownMenuItem
          onClick={onUploadFile}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4 text-muted-foreground shrink-0" />
          <span>{t('Unggah file')}</span>
        </DropdownMenuItem>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer">
            <Folder className="w-4 h-4 text-muted-foreground shrink-0" />
            <span>{t('Proyek')}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            sideOffset={6}
            className="w-52 p-1.5 rounded-xl bg-popover text-popover-foreground border border-border shadow-xl"
          >
            {projects.map((proj) => {
              const isSelected = activeProjectId === proj.id;
              return (
                <DropdownMenuItem
                  key={proj.id}
                  onClick={() => onSelectProject(isSelected ? null : proj.id)}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer"
                >
                  <span className="truncate font-medium">{proj.name}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                </DropdownMenuItem>
              );
            })}
            {projects.length > 0 && <DropdownMenuSeparator className="my-1" />}
            <DropdownMenuItem
              onClick={onOpenCreateProject}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
            >
              <FolderPlus className="w-4 h-4 text-muted-foreground shrink-0" />
              <span>{t('Buat Proyek')}</span>
            </DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuItem
          onClick={() => onOpenManageModal('connectors')}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4 text-muted-foreground shrink-0" />
          <span>{t('Tambah Konektor')}</span>
        </DropdownMenuItem>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer">
            <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
            <span>{t('Berkas')}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            sideOffset={6}
            className="w-64 p-1.5 rounded-xl bg-popover text-popover-foreground border border-border shadow-xl"
          >
            <div className="px-1 pb-1.5" onKeyDown={(e) => e.stopPropagation()}>
              <Input
                value={fileSearch}
                onChange={(e) => setFileSearch(e.target.value)}
                placeholder={t('Cari berkas...')}
                className="h-7 text-xs bg-muted/50 border-border/80"
              />
            </div>
            <div className="max-h-56 overflow-y-auto space-y-0.5">
              {filteredFiles.length === 0 ? (
                <div className="px-2.5 py-3 text-center text-2xs text-muted-foreground">
                  {t('Belum ada berkas tersimpan')}
                </div>
              ) : (
                filteredFiles.map((file, idx) => (
                  <DropdownMenuItem
                    key={`${file.name}-${idx}`}
                    onClick={() => onPickRecentFile(file.name)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate">{file.name}</span>
                  </DropdownMenuItem>
                ))
              )}
            </div>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuSeparator className="my-1" />

        <DropdownMenuItem
          onClick={onOpenCreditsDialog}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
        >
          <AlertTriangle className="w-4 h-4 text-muted-foreground shrink-0" />
          <span>{t('Batas Penggunaan')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export type AtlasAddonsSection = 'connectors' | 'ai-credits' | 'dew';

export interface AtlasAddonsDialogsProps {
  isCreateProjectOpen: boolean;
  onCloseCreateProject: () => void;
  onCreateProject: (name: string, description: string) => void;
  manageModalSection: AtlasAddonsSection | null;
  onCloseManageModal: () => void;
  onSelectSection?: (section: AtlasAddonsSection) => void;
  creditsStatus?: AiCreditsStatus;
  connectedApps: string[];
  connectingAppId?: string | null;
  githubAccount?: { login?: string | null; avatarUrl?: string | null } | null;
  onToggleConnector: (appId: string) => void;
}

export function AtlasAddonsDialogs({
  isCreateProjectOpen,
  onCloseCreateProject,
  onCreateProject,
  manageModalSection,
  onCloseManageModal,
  onSelectSection,
  creditsStatus,
  connectedApps,
  connectingAppId,
  githubAccount,
  onToggleConnector,
}: AtlasAddonsDialogsProps) {
  const { t } = useTranslation();
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [appSearch, setAppSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | 'Developer'>('Semua');
  const activeSection: AtlasAddonsSection = manageModalSection ?? 'connectors';

  const navGroups: SettingsNavGroup[] = [
    {
      key: 'atlas-addons',
      title: t('Atlas Add-ons'),
      items: [
        {
          id: 'connectors',
          label: t('Connect Apps'),
          icon: <Plug className="w-4 h-4 shrink-0" />,
          badge: connectedApps.length > 0 ? (
            <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4">
              {connectedApps.length}
            </Badge>
          ) : undefined,
        },
        {
          id: 'ai-credits',
          label: t('Kredit AI & Saldo Dew'),
          icon: <Zap className="w-4 h-4 shrink-0" />,
          badge: creditsStatus && !creditsStatus.isUnlimited ? (
            <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4">
              {creditsStatus.remainingToday}
            </Badge>
          ) : undefined,
        },
        {
          id: 'dew',
          label: t('Isi Saldo Dew'),
          icon: <Droplet className="w-4 h-4 shrink-0" />,
        },
      ],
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

  return (
    <>
      <SmallDialog
        open={isCreateProjectOpen}
        onOpenChange={(open) => {
          if (!open) {
            setProjectName('');
            setProjectDesc('');
            onCloseCreateProject();
          }
        }}
        title={t('Buat Proyek Baru')}
        description={t('Kelompokkan percakapan dan instruksi khusus untuk proyek ini.')}
        icon={<FolderPlus className="w-5 h-5 text-primary" />}
        variant="default"
        confirmLabel={t('Buat Proyek')}
        onConfirm={() => {
          const trimmed = projectName.trim();
          if (!trimmed) {
            toast.error(t('Nama proyek wajib diisi'));
            return;
          }
          onCreateProject(trimmed, projectDesc.trim());
          setProjectName('');
          setProjectDesc('');
          onCloseCreateProject();
        }}
      >
        <div className="space-y-3 py-1">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Nama Proyek')}</label>
            <Input
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder={t('Contoh: Peluncuran Produk Q4')}
              autoFocus
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Instruksi / Catatan (Opsional)')}</label>
            <Input
              value={projectDesc}
              onChange={(e) => setProjectDesc(e.target.value)}
              placeholder={t('Fokus pada riset pasar & dokumen...')}
              className="h-8 text-xs"
            />
          </div>
        </div>
      </SmallDialog>

      <TwoPaneSettingsDialog
        open={manageModalSection !== null}
        onOpenChange={(open) => {
          if (!open) {
            onCloseManageModal();
          }
        }}
        title={t('Atlas Add-Ons')}
        groups={navGroups}
        activeSection={activeSection}
        onSectionChange={(section) => onSelectSection?.(section as AtlasAddonsSection)}
        initialMobileView="detail"
      >
        {activeSection === 'connectors' && (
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
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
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
        )}

        {activeSection === 'ai-credits' && (
          <AiCreditsPanel status={creditsStatus} onTopUp={() => onSelectSection?.('dew')} />
        )}

        {activeSection === 'dew' && (
          <DewTopupPanel active={activeSection === 'dew'} />
        )}
      </TwoPaneSettingsDialog>
    </>
  );
}
