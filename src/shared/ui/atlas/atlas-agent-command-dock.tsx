import { useState } from 'react';
import type React from 'react';
import { Send, Loader2, Paperclip, X, ChevronDown, Check, Folder, KeyRound, SlidersHorizontal, Sparkles } from 'lucide-react';
import { AtlasByokDialog } from '@/shared/ui/atlas/atlas-byok-dialog.tsx';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import type { AiModelOption, AtlasProject } from '@/shared/contracts/atlas-agent/index';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';
import { AtlasPromptPlusMenu } from '@/shared/ui/atlas/atlas-prompt-addons.tsx';
import { formatFileSize } from '@/shared/utils/atlas/format-file-size.ts';
import { getModelDisplayName } from '@/shared/api/atlas-agent/ai-model-catalog';

type Translator = (key: string, params?: Record<string, any>) => string;

export function AtlasAgentCommandDock({
  inputPrompt,
  setInputPrompt,
  attachedFiles,
  activeProjectId,
  projects,
  setActiveProjectId,
  activeSkills,
  setActiveSkills,
  availableModels,
  selectedModel,
  onSelectModel,
  isLoading,
  onSubmit,
  onFileSelect,
  onRemoveFile,
  fileInputRef,
  textareaRef,
  onOpenManageModal,
  onOpenCreditsDialog,
  onCreateProject,
  recentFiles,
  currentUser,
  requireAuth,
  horizontalPadding,
  t,
}: {
  inputPrompt: string;
  setInputPrompt: React.Dispatch<React.SetStateAction<string>>;
  attachedFiles: File[];
  activeProjectId: string | null;
  projects: AtlasProject[];
  setActiveProjectId: (id: string | null) => void;
  activeSkills: string[];
  setActiveSkills: React.Dispatch<React.SetStateAction<string[]>>;
  availableModels: AiModelOption[];
  selectedModel: string;
  onSelectModel: (modelId: string) => void;
  isLoading: boolean;
  onSubmit: () => void;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveFile: (index: number) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onOpenManageModal?: (section: AtlasAddonsSection) => void;
  onOpenCreditsDialog: () => void;
  onCreateProject: () => void;
  recentFiles: Array<{ name: string; size?: number }>;
  currentUser: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  horizontalPadding?: string;
  t: Translator;
}) {
  const [byokOpen, setByokOpen] = useState(false);

  return (
    <div
      className={cn(
        'sticky bottom-0 z-20 shrink-0 bg-background flex flex-col w-full',
        LAYOUT_PAGE_SPACING.INPUT_DOCK_PADDING,
        horizontalPadding || LAYOUT_PAGE_SPACING.HORIZONTAL,
      )}
    >
      <div className="w-full flex flex-col gap-1.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          className="relative flex flex-col justify-center min-h-[52px] max-h-[50vh] rounded-xl bg-muted/70 dark:bg-card border border-border hover:border-foreground/30 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 px-3 py-1.5 transition-all shadow-xs w-full"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={onFileSelect}
          />

          {(attachedFiles.length > 0 || activeProjectId || activeSkills.length > 0) && (
            <div className="flex flex-wrap gap-1.5 px-1.5 pb-2">
              {activeProjectId && (() => {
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
          )}

          <div className="flex items-end gap-1.5 w-full">
            <AtlasPromptPlusMenu
              onUploadFile={() => {
                if (!currentUser && requireAuth) {
                  requireAuth(
                    () => fileInputRef.current?.click(),
                    t('Unggah Dokumen'),
                    t('Masuk ke Anticeil untuk menganalisis file dan dokumen.'),
                  );
                  return;
                }
                fileInputRef.current?.click();
              }}
              projects={projects}
              activeProjectId={activeProjectId}
              onSelectProject={setActiveProjectId}
              onOpenCreateProject={onCreateProject}
              onOpenManageModal={onOpenManageModal}
              onOpenCreditsDialog={onOpenCreditsDialog}
              recentFiles={recentFiles}
              onPickRecentFile={(fileName) => {
                setInputPrompt((prev) => (prev ? `${prev} [Berkas: ${fileName}]` : `Analisis berkas ${fileName}: `));
                textareaRef.current?.focus();
              }}
            />

            <textarea
              ref={textareaRef}
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  onSubmit();
                }
              }}
              placeholder={t("Tanya atau perintahkan Atlas (contoh: 'buatkan kalkulator', 'buka whiteboard', 'kirim DM')...")}
              className={cn(
                "flex-1 resize-none border-0 bg-transparent py-2 px-2 text-xs leading-5 focus:outline-hidden placeholder:text-muted-foreground/60 transition-colors custom-scrollbar",
                !inputPrompt
                  ? "h-[36px] min-h-[36px] max-h-[36px] overflow-hidden whitespace-nowrap text-ellipsis placeholder:truncate placeholder:whitespace-nowrap placeholder:overflow-hidden placeholder:text-ellipsis"
                  : "min-h-[36px] max-h-[156px] whitespace-pre-wrap break-words"
              )}
              rows={1}
            />

            <div className="flex items-center gap-1.5 shrink-0 pr-0.5 mb-0.5">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-1 px-2 sm:px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-accent/60 rounded-full border border-border/60 transition-colors cursor-pointer select-none"
                    title={t('Ganti Model AI')}
                  >
                    <span className="max-w-[70px] sm:max-w-[150px] truncate text-2xs sm:text-xs">
                      {getModelDisplayName(selectedModel)}
                    </span>
                    <ChevronDown className="size-3.5 opacity-70 shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" side="top" sideOffset={8} className="w-72 p-1.5 max-h-80 overflow-y-auto">
                  <DropdownMenuLabel className="text-2xs font-semibold text-muted-foreground label-caps px-2 py-1">
                    {t('Model')} ({availableModels.length})
                  </DropdownMenuLabel>
                  {availableModels.length === 0 ? (
                    <div className="px-2 py-3 text-xs text-muted-foreground">
                      {t('Belum ada model yang tersedia untuk paket Anda.')}
                    </div>
                  ) : (
                    availableModels.map((model) => {
                      const isSelected = model.id === selectedModel;
                      return (
                        <DropdownMenuItem
                          key={model.id}
                          onClick={() => onSelectModel(model.id)}
                          className="group flex items-start gap-2 p-2 rounded-lg cursor-pointer"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  'text-xs font-semibold truncate',
                                  isSelected
                                    ? 'text-primary group-data-[highlighted]:text-accent-foreground'
                                    : 'text-foreground group-data-[highlighted]:text-accent-foreground',
                                )}
                              >
                                {model.name}
                              </span>
                            </div>
                            <p className="text-xss text-muted-foreground group-data-[highlighted]:text-accent-foreground/85 line-clamp-1 mt-0.5">
                              {model.desc}
                            </p>
                          </div>
                          {isSelected && (
                            <Check className="size-4 text-primary group-data-[highlighted]:text-accent-foreground shrink-0 mt-0.5" />
                          )}
                        </DropdownMenuItem>
                      );
                    })
                  )}
                  <DropdownMenuSeparator className="my-1" />
                  <DropdownMenuItem
                    onClick={onOpenCreditsDialog}
                    className="flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs text-muted-foreground hover:text-foreground"
                  >
                    <Sparkles className="size-3.5 shrink-0" />
                    <span>{t('Lihat Kredit AI')}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      if (onOpenManageModal) {
                        onOpenManageModal('byok');
                      } else {
                        setByokOpen(true);
                      }
                    }}
                    className="flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs text-muted-foreground hover:text-foreground"
                  >
                    <KeyRound className="size-3.5 shrink-0" />
                    <span>{t('API Key Sendiri (BYOK)')}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Button
                type="submit"
                size="icon"
                disabled={(!inputPrompt.trim() && attachedFiles.length === 0) || isLoading}
                className="size-8 bg-primary text-primary-foreground hover:opacity-90 rounded-full cursor-pointer shrink-0 disabled:opacity-40 shadow-xs"
                title={t('Kirim Perintah')}
              >
                {isLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
      <AtlasByokDialog open={byokOpen} onOpenChange={setByokOpen} />
    </div>
  );
}
