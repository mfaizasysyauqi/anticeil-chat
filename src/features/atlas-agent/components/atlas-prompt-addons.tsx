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
  Mail,
  HardDrive,
  Calendar,
  GitBranch,
  BookOpen,
  Wallet,
} from 'lucide-react';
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
import { toast } from 'sonner';

export interface AtlasProject {
  id: string;
  name: string;
  description?: string;
}

export interface AtlasSkillItem {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
}

export const ATLAS_DOCUMENT_SKILLS: AtlasSkillItem[] = [
  {
    id: 'docx',
    label: 'docx',
    description: 'Buat, sunting, dan format dokumen Word (.docx) terstruktur.',
    icon: <FileText className="w-4 h-4 text-sky-500 shrink-0" />,
  },
  {
    id: 'pdf',
    label: 'pdf',
    description: 'Ekstrak, ringkas, dan susun laporan PDF siap cetak.',
    icon: <FileText className="w-4 h-4 text-rose-500 shrink-0" />,
  },
  {
    id: 'pptx',
    label: 'pptx',
    description: 'Rancang deck presentasi slide (.pptx) secara otomatis.',
    icon: <Presentation className="w-4 h-4 text-amber-500 shrink-0" />,
  },
  {
    id: 'xlsx',
    label: 'xlsx',
    description: 'Olah tabel data, rumus, dan spreadsheet Excel (.xlsx).',
    icon: <FileSpreadsheet className="w-4 h-4 text-emerald-500 shrink-0" />,
  },
];

interface ConnectorApp {
  id: string;
  name: string;
  desc: string;
  category: 'Produktivitas' | 'Developer' | 'Keuangan';
  icon: React.ReactNode;
}

const CONNECTOR_APPS: ConnectorApp[] = [
  {
    id: 'gmail',
    name: 'Gmail',
    desc: 'Cari kotak masuk, rangkum email, dan buat draf balasan.',
    category: 'Produktivitas',
    icon: <Mail className="w-5 h-5 text-rose-500" />,
  },
  {
    id: 'gdrive',
    name: 'Google Drive',
    desc: 'Temukan dokumen, spreadsheet, dan file di Drive Anda.',
    category: 'Produktivitas',
    icon: <HardDrive className="w-5 h-5 text-amber-500" />,
  },
  {
    id: 'gcal',
    name: 'Google Calendar',
    desc: 'Periksa jadwal rapat dan rencanakan agenda harian.',
    category: 'Produktivitas',
    icon: <Calendar className="w-5 h-5 text-sky-500" />,
  },
  {
    id: 'github',
    name: 'GitHub',
    desc: 'Cari kode, issue, dan pull request di repositori Anda.',
    category: 'Developer',
    icon: <GitBranch className="w-5 h-5 text-foreground" />,
  },
  {
    id: 'notion',
    name: 'Notion',
    desc: 'Cari halaman catatan, wiki tim, dan basis pengetahuan.',
    category: 'Produktivitas',
    icon: <BookOpen className="w-5 h-5 text-foreground" />,
  },
  {
    id: 'finance',
    name: 'Keuangan',
    desc: 'Hubungkan akun keuangan untuk analisis arus kas & anggaran.',
    category: 'Keuangan',
    icon: <Wallet className="w-5 h-5 text-emerald-500" />,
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
  recentFiles,
  onPickRecentFile,
}: AtlasPromptPlusMenuProps) {
  const [fileSearch, setFileSearch] = useState('');

  const filteredFiles = useMemo(() => {
    const q = fileSearch.trim().toLowerCase();
    if (!q) return recentFiles;
    return recentFiles.filter((f) => f.name.toLowerCase().includes(q));
  }, [recentFiles, fileSearch]);

  const visibleSkills = ATLAS_DOCUMENT_SKILLS.filter((s) => enabledSkills.includes(s.id));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:text-foreground hover:bg-accent/60 rounded-full cursor-pointer shrink-0 mb-0.5"
          title="Tambah lampiran, proyek, keterampilan, atau konektor"
          aria-label="Menu tambah lampiran"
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
          <span>Unggah file</span>
        </DropdownMenuItem>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer">
            <Folder className="w-4 h-4 text-muted-foreground shrink-0" />
            <span>Proyek</span>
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
              <span>Buat Proyek</span>
            </DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuSeparator className="my-1" />

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer">
            <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0" />
            <span>Keterampilan</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            sideOffset={6}
            className="w-52 p-1.5 rounded-xl bg-popover text-popover-foreground border border-border shadow-xl"
          >
            {visibleSkills.map((skill) => {
              const isSelected = activeSkills.includes(skill.id);
              return (
                <DropdownMenuItem
                  key={skill.id}
                  onClick={() => onToggleSkill(skill.id)}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    {skill.icon}
                    <span>{skill.label}</span>
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                </DropdownMenuItem>
              );
            })}
            {visibleSkills.length > 0 && <DropdownMenuSeparator className="my-1" />}
            <DropdownMenuItem
              onClick={() => onOpenManageModal('skills')}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0" />
              <span>Kelola keterampilan</span>
            </DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuItem
          onClick={() => onOpenManageModal('connectors')}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4 text-muted-foreground shrink-0" />
          <span>Tambah Konektor</span>
        </DropdownMenuItem>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer">
            <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
            <span>Berkas</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            sideOffset={6}
            className="w-64 p-1.5 rounded-xl bg-popover text-popover-foreground border border-border shadow-xl"
          >
            <div className="px-1 pb-1.5" onKeyDown={(e) => e.stopPropagation()}>
              <Input
                value={fileSearch}
                onChange={(e) => setFileSearch(e.target.value)}
                placeholder="Cari berkas..."
                className="h-7 text-xs bg-muted/50 border-border/80"
              />
            </div>
            <div className="max-h-56 overflow-y-auto space-y-0.5">
              {filteredFiles.length === 0 ? (
                <div className="px-2.5 py-3 text-center text-[11px] text-muted-foreground">
                  Belum ada berkas tersimpan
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
  onToggleConnector,
  enabledSkills,
  onToggleEnabledSkill,
}: AtlasAddonsDialogsProps) {
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [appSearch, setAppSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | 'Produktivitas' | 'Developer' | 'Keuangan'>('Semua');

  const navGroups: SettingsNavGroup[] = [
    {
      key: 'atlas-addons',
      title: 'Atlas Add-ons',
      items: [
        {
          id: 'connectors',
          label: 'Connect Apps',
          icon: <Plug className="w-4 h-4 shrink-0" />,
          badge: connectedApps.length > 0 ? (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
              {connectedApps.length}
            </Badge>
          ) : undefined,
        },
        {
          id: 'skills',
          label: 'Keterampilan',
          icon: <SlidersHorizontal className="w-4 h-4 shrink-0" />,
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
        title="Buat Proyek Baru"
        description="Kelompokkan percakapan dan instruksi khusus untuk proyek ini."
        icon={<FolderPlus className="w-5 h-5 text-primary" />}
        variant="default"
        confirmLabel="Buat Proyek"
        onConfirm={() => {
          const trimmed = projectName.trim();
          if (!trimmed) {
            toast.error('Nama proyek wajib diisi');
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
            <label className="text-xs font-semibold text-foreground">Nama Proyek</label>
            <Input
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Contoh: Peluncuran Produk Q4"
              autoFocus
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Instruksi / Catatan (Opsional)</label>
            <Input
              value={projectDesc}
              onChange={(e) => setProjectDesc(e.target.value)}
              placeholder="Fokus pada riset pasar & dokumen..."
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
        title={manageModalSection === 'skills' ? 'Keterampilan' : 'Connect Apps'}
        groups={navGroups}
        activeSection={manageModalSection || 'connectors'}
        onSectionChange={(sec) => onChangeManageSection(sec as 'connectors' | 'skills')}
        initialMobileView="detail"
      >
        {manageModalSection === 'connectors' ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-foreground">Connect Apps</h2>
                <p className="text-xs text-muted-foreground">
                  Hubungkan aplikasi eksternal agar Atlas dapat mencari dan membantu pekerjaan Anda.
                </p>
              </div>
              <span className="text-xs font-medium text-muted-foreground shrink-0">
                {connectedApps.length} terhubung
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder="Cari aplikasi konektor..."
                className="pl-8 h-9 text-xs bg-muted/40"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['Semua', 'Produktivitas', 'Developer', 'Keuangan'] as const).map((cat) => (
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
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredConnectors.map((app) => {
                const isConnected = connectedApps.includes(app.id);
                return (
                  <div
                    key={app.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card/60 hover:bg-card transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-9 rounded-lg bg-muted/60 border border-border/60 flex items-center justify-center shrink-0">
                        {app.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground truncate">{app.name}</div>
                        <div className="text-[11px] text-muted-foreground line-clamp-1">{app.desc}</div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={isConnected ? 'secondary' : 'outline'}
                      onClick={() => onToggleConnector(app.id)}
                      className="h-7 px-2.5 text-xs shrink-0 cursor-pointer"
                    >
                      {isConnected ? 'Terhubung' : 'Connect'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-foreground">Kelola Keterampilan</h2>
              <p className="text-xs text-muted-foreground">
                Aktifkan atau nonaktifkan keterampilan format dokumen di menu + Atlas Agent.
              </p>
            </div>
            <div className="space-y-2.5">
              {ATLAS_DOCUMENT_SKILLS.map((skill) => {
                const isEnabled = enabledSkills.includes(skill.id);
                return (
                  <div
                    key={skill.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border bg-card/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-9 rounded-lg bg-muted/60 border border-border/60 flex items-center justify-center shrink-0">
                        {skill.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground uppercase">{skill.label}</div>
                        <div className="text-[11px] text-muted-foreground">{skill.description}</div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={isEnabled ? 'default' : 'outline'}
                      onClick={() => onToggleEnabledSkill(skill.id)}
                      className="h-7 px-3 text-xs shrink-0 cursor-pointer"
                    >
                      {isEnabled ? 'Aktif' : 'Aktifkan'}
                    </Button>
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
