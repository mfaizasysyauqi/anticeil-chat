import { useMemo, useState } from 'react';
import { Plus, FilePlus2, Folder, FolderPlus, FileText, Check, AlertTriangle, AudioLines } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/shared/ui/dropdown-menu';
import { useTranslation } from '@/core/i18n/index';
import type { AtlasProject } from '@/shared/contracts/atlas-agent/index';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';

export interface AtlasPromptPlusMenuProps {
  onUploadFile: () => void;
  projects: AtlasProject[];
  activeProjectId: string | null;
  onSelectProject: (projectId: string | null) => void;
  onOpenCreateProject: () => void;
  onOpenManageModal?: (section: AtlasAddonsSection) => void;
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
          className="size-8 text-muted-foreground hover:text-foreground hover:bg-accent/60 rounded-full cursor-pointer shrink-0 mb-0.5"
          title={t('Tambah lampiran, proyek, keterampilan, atau konektor')}
          aria-label={t('Menu tambah lampiran')}
        >
          <Plus className="size-4" />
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
          <FilePlus2 className="size-4 text-muted-foreground shrink-0" />
          <span>{t('Unggah file')}</span>
        </DropdownMenuItem>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer">
            <Folder className="size-4 text-muted-foreground shrink-0" />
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
                  {isSelected && <Check className="size-3.5 text-primary shrink-0" />}
                </DropdownMenuItem>
              );
            })}
            {projects.length > 0 && <DropdownMenuSeparator className="my-1" />}
            <DropdownMenuItem
              onClick={onOpenCreateProject}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
            >
              <FolderPlus className="size-4 text-muted-foreground shrink-0" />
              <span>{t('Buat Proyek')}</span>
            </DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuItem
          onClick={() => onOpenManageModal?.('connectors')}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
        >
          <Plus className="size-4 text-muted-foreground shrink-0" />
          <span>{t('Tambah Konektor')}</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => onOpenManageModal?.('voice')}
          className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
        >
          <AudioLines className="size-4 text-muted-foreground shrink-0" />
          <span>{t('Suara Atlas')}</span>
        </DropdownMenuItem>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer">
            <FileText className="size-4 text-muted-foreground shrink-0" />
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
                    <FileText className="size-3.5 text-primary shrink-0" />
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
          <AlertTriangle className="size-4 text-muted-foreground shrink-0" />
          <span>{t('Batas Penggunaan')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
