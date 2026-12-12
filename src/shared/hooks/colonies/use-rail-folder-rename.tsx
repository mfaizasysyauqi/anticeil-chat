import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { Popover, PopoverAnchor, PopoverContent } from '@/shared/ui/popover';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n';
import type { RailFolder } from '@/shared/hooks/colonies/use-rail-folders-state';

interface UseRailFolderRenameOptions {
  currentFolders: RailFolder[];
  updateCurrentFolders: (folders: RailFolder[]) => void;
}

export function useRailFolderRename({
  currentFolders,
  updateCurrentFolders,
}: UseRailFolderRenameOptions) {
  const { t } = useTranslation();
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [folderNameDraft, setFolderNameDraft] = useState('');

  const handleSaveFolderName = (folderId: string) => {
    const trimmed = folderNameDraft.trim();
    if (trimmed) {
      updateCurrentFolders(
        currentFolders.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f)),
      );
    }
    setRenamingFolderId(null);
  };

  const renderFolderRenameControls = (folder: RailFolder, children: React.ReactNode) => (
    <Popover
      open={renamingFolderId === folder.id}
      onOpenChange={(open) => {
        if (!open) setRenamingFolderId(null);
      }}
    >
      <PopoverAnchor asChild>
        <div className="relative group/folder flex items-center justify-center">
          {children}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setFolderNameDraft(folder.name || '');
              setRenamingFolderId(folder.id);
            }}
            title={t('Ubah Nama Folder')}
            aria-label={t('Ubah Nama Folder')}
            className="absolute -top-1 -right-1 z-20 size-4 rounded-full bg-background border border-border text-muted-foreground hover:text-foreground hover:border-primary/60 shadow-xs flex items-center justify-center opacity-0 group-hover/folder:opacity-100 transition-opacity cursor-pointer"
          >
            <Pencil className="size-2.5" />
          </button>
        </div>
      </PopoverAnchor>
      <PopoverContent side="right" align="start" sideOffset={10} className="w-56 p-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveFolderName(folder.id);
          }}
          className="space-y-2"
        >
          <div className="text-2xs font-semibold text-muted-foreground">
            {t('Ubah Nama Folder')}
          </div>
          <Input
            value={folderNameDraft}
            onChange={(e) => setFolderNameDraft(e.target.value)}
            placeholder={t('Nama folder...')}
            autoFocus
            className="h-7 text-xs"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setRenamingFolderId(null);
              }
            }}
          />
          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-2xs"
              onClick={() => setRenamingFolderId(null)}
            >
              {t('Batal')}
            </Button>
            <Button type="submit" size="sm" className="h-6 px-2 text-2xs">
              {t('Simpan')}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );

  return {
    renderFolderRenameControls,
  };
}
