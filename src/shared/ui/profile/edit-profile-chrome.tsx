import { Eye, Layers, Pencil, X } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

type ViewMode = 'edit' | 'preview' | 'widgets';

export interface EditProfileChromeProps {
  activeViewMode: ViewMode;
  setActiveViewMode: (mode: ViewMode) => void;
  onClose: () => void;
}

export function EditProfileChrome({
  activeViewMode,
  setActiveViewMode,
  onClose,
}: EditProfileChromeProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex md:hidden items-center justify-between px-4 py-2.5 border-b border-border/60 bg-card shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-foreground">{t('Edit Profil')}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          title={t('Tutup')}
          aria-label={t('Tutup')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex md:hidden items-center px-3 py-2 bg-muted/40 border-b border-border/60 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setActiveViewMode('edit')}
          className={cn(
            'flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
            activeViewMode === 'edit'
              ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
          )}
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>{t('Edit')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveViewMode('preview')}
          className={cn(
            'flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
            activeViewMode === 'preview'
              ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
          )}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{t('Pratinjau')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveViewMode('widgets')}
          className={cn(
            'flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
            activeViewMode === 'widgets'
              ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
          )}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{t('Widget')}</span>
        </button>
      </div>

      <div className="hidden md:flex absolute top-3.5 right-4 z-50">
        <button
          type="button"
          onClick={onClose}
          className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          title={t('Tutup')}
          aria-label={t('Tutup')}
        >
          <X className="w-4 h-4 stroke-[2.2]" />
        </button>
      </div>
    </>
  );
}
