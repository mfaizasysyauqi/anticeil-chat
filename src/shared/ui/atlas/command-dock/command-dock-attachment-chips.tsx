import type React from 'react';
import { Folder, Paperclip, SlidersHorizontal, X } from 'lucide-react';
import type { AtlasProject } from '@/shared/contracts/atlas-agent/index';
import { formatFileSize } from '@/shared/utils/atlas/format-file-size.ts';
import type { Translator } from './types';

interface CommandDockAttachmentChipsProps {
  attachedFiles: File[];
  activeProjectId: string | null;
  projects: AtlasProject[];
  activeSkills: string[];
  setActiveProjectId: (id: string | null) => void;
  setActiveSkills: React.Dispatch<React.SetStateAction<string[]>>;
  onRemoveFile: (index: number) => void;
  t: Translator;
}

export function CommandDockAttachmentChips({
  attachedFiles,
  activeProjectId,
  projects,
  activeSkills,
  setActiveProjectId,
  setActiveSkills,
  onRemoveFile,
  t,
}: CommandDockAttachmentChipsProps) {
  if (attachedFiles.length === 0 && !activeProjectId && activeSkills.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1.5 px-1.5 pb-2">
      {activeProjectId &&
        (() => {
          const proj = projects.find((p) => p.id === activeProjectId);
          if (!proj) return null;
          return (
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 border border-primary/30 rounded-lg text-xs text-primary">
              <Folder className="size-3.5 shrink-0" />
              <span className="max-w-[140px] truncate font-medium">{proj.name}</span>
              <button
                type="button"
                onClick={() => setActiveProjectId(null)}
                className="hover:text-foreground ml-0.5 p-0.5 rounded-full cursor-pointer"
                title={t('Lepas proyek')}
              >
                <X className="size-3" />
              </button>
            </div>
          );
        })()}
      {activeSkills.map((skillId) => (
        <div
          key={skillId}
          className="flex items-center gap-1.5 px-2.5 py-1 bg-muted/80 border border-border/80 rounded-lg text-xs text-foreground"
        >
          <SlidersHorizontal className="size-3 text-primary shrink-0" />
          <span className="font-medium label-caps">{skillId}</span>
          <button
            type="button"
            onClick={() => setActiveSkills((prev) => prev.filter((id) => id !== skillId))}
            className="text-muted-foreground hover:text-foreground ml-0.5 p-0.5 rounded-full cursor-pointer"
            title={t('Hapus keterampilan')}
          >
            <X className="size-3" />
          </button>
        </div>
      ))}
      {attachedFiles.map((file, idx) => (
        <div
          key={idx}
          className="flex items-center gap-1.5 px-2.5 py-1 bg-muted/80 border border-border/80 rounded-lg text-xs text-foreground animate-in fade-in duration-150"
        >
          <Paperclip className="size-3.5 text-primary shrink-0" />
          <span className="max-w-[140px] truncate font-medium">{file.name}</span>
          <span className="text-xss text-muted-foreground">({formatFileSize(file.size)})</span>
          <button
            type="button"
            onClick={() => onRemoveFile(idx)}
            className="text-muted-foreground hover:text-foreground ml-1 p-0.5 rounded-full hover:bg-background cursor-pointer"
            title={t('Hapus file')}
          >
            <X className="size-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
