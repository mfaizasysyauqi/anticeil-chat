import React, { useMemo, useState } from 'react';
import {
  Plus,
  FilePlus2,
  Folder,
  FolderPlus,
  SlidersHorizontal,
  FileText,
  FileSpreadsheet,
  Presentation,
  Search,
  Plug,
  Check,
  Key,
} from 'lucide-react';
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
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import type { AtlasProject } from '../types';

export type { AtlasProject };

export interface AtlasSkillItem {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
}

export interface BYOKApiKeyItem {
  id: string;
  label: string;
  description: string;
  placeholder: string;
}

export const ATLAS_DOCUMENT_SKILLS: AtlasSkillItem[] = [];

export const BYOK_API_KEYS: BYOKApiKeyItem[] = [
  {
    id: 'openai',
    label: 'OpenAI API Key',
    description: 'Masukkan API Key OpenAI untuk mengakses model GPT.',
    placeholder: 'sk-...',
  },
  {
    id: 'anthropic',
    label: 'Anthropic API Key',
    description: 'Masukkan API Key Anthropic untuk mengakses model Claude.',
    placeholder: 'sk-ant-...',
  },
  {
    id: 'google',
    label: 'Google AI API Key',
    description: 'Masukkan API Key Google AI untuk mengakses model Gemini.',
    placeholder: 'AIza...',
  },
];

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
  activeSkills: string[];
  enabledSkills: string[];
  onToggleSkill: (skillId: string) => void;
  onOpenManageModal: (section: 'connectors' | 'skills') => void;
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
  activeSkills,
  enabledSkills,
  onToggleSkill,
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

  const visibleSkills = ATLAS_DOCUMENT_SKILLS.filter((s) => enabledSkills.includes(s.id));
const visibleBYOKKeys = BYOK_API_KEYS.filter((s) => enabledSkills.includes(s.id));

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

        <DropdownMenuSeparator className="my-1" />

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer">
            <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0" />
            <span>{t('BYOK API Key')}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            sideOffset={6}
            className="w-52 p-1.5 rounded-xl bg-popover text-popover-foreground border border-border shadow-xl"
          >
            {visibleBYOKKeys.map((key) => {
              const isSelected = activeSkills.includes(key.id);
              return (
                <DropdownMenuItem
                  key={key.id}
                  onClick={() => onToggleSkill(key.id)}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Key className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span>{key.label}</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                </DropdownMenuItem>
              );
            })}
            {visibleBYOKKeys.length > 0 && <DropdownMenuSeparator className="my-1" />}
            <DropdownMenuItem
              onClick={() => onOpenManageModal('skills')}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0" />
              <span>{t('Kelola BYOK API Key')}</span>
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
                <div className="px-2.5 py-3 text-center text-[11px] text-muted-foreground">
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

export interface AtlasAddonsDialogsProps {
  isCreateProjectOpen: boolean;
  onCloseCreateProject: () => void;
  onCreateProject: (name: string, description: string) => void;
  manageModalSection: 'connectors' | 'skills' | null;
  onChangeManageSection: (section: 'connectors' | 'skills' | null) => void;
  connectedApps: string[];
  connectingAppId?: string | null;
  githubAccount?: { login?: string | null; avatarUrl?: string | null } | null;
  onToggleConnector: (appId: string) => void;
  enabledSkills: string[];
  onToggleEnabledSkill: (skillId: string) => void;
}

export function AtlasAddonsDialogs({
  isCreateProjectOpen,
  onCloseCreateProject,
  onCreateProject,
  manageModalSection,
  onChangeManageSection,
  connectedApps,
  connectingAppId,
  githubAccount,
  onToggleConnector,
  enabledSkills,
  onToggleEnabledSkill,
}: AtlasAddonsDialogsProps) {
  const { t } = useTranslation();
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [appSearch, setAppSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | 'Developer'>('Semua');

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
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
              {connectedApps.length}
            </Badge>
          ) : undefined,
        },
        {
          id: 'skills',
          label: t('BYOK API Key'),
          icon: <Key className="w-4 h-4 shrink-0" />,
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
          if (!open) onChangeManageSection(null);
        }}
        title={manageModalSection === 'skills' ? t('Keterampilan') : t('Connect Apps')}
        groups={navGroups}
        activeSection={manageModalSection || 'connectors'}
        onSectionChange={(sec) => onChangeManageSection(sec as 'connectors' | 'skills')}
        initialMobileView="detail"
      >
        {manageModalSection === 'connectors' ? (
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
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-success/15 text-success-text border border-success/30">
                              <span className="size-1.5 rounded-full bg-success" />
                              {t('OAuth Aktif')}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground line-clamp-1">{subtitle}</div>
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
        ) : (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-foreground">{t('Kelola BYOK API Key')}</h2>
              <p className="text-xs text-muted-foreground">
                {t('Masukkan API Key penyedia LLM untuk digunakan oleh Atlas Agent. Kunci disimpan secara lokal dan tidak dikirim ke server kami.')}
              </p>
            </div>
            <div className="space-y-2.5">
              {BYOK_API_KEYS.map((key) => {
                const isEnabled = enabledSkills.includes(key.id);
                return (
                  <div
                    key={key.id}
                    className="flex flex-col gap-2 p-3 rounded-xl border border-border bg-card/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-9 rounded-lg bg-muted/60 border border-border/60 flex items-center justify-center shrink-0">
                        <Key className="w-5 h-5 text-muted-foreground shrink-0" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-foreground">{key.label}</div>
                        <div className="text-[11px] text-muted-foreground">{key.description}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="password"
                        placeholder={key.placeholder}
                        value={enabledSkills.includes(key.id) ? '••••••••' : ''}
                        readOnly={!enabledSkills.includes(key.id)}
                        className="flex-1 h-8 text-xs bg-muted/50 border-border/80"
                        disabled={!enabledSkills.includes(key.id)}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant={enabledSkills.includes(key.id) ? 'default' : 'outline'}
                        onClick={() => onToggleEnabledSkill(key.id)}
                        className="h-7 px-3 text-xs shrink-0 cursor-pointer"
                      >
                        {enabledSkills.includes(key.id) ? t('Aktif') : t('Aktifkan')}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </TwoPaneSettingsDialog>
    </>
  );
}
