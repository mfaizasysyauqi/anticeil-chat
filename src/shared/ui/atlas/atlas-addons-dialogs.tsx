import { useState } from 'react';
import { FolderPlus } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';

export function AtlasAddonsDialogs({
  isCreateProjectOpen,
  onCloseCreateProject,
  onCreateProject,
}: AtlasAddonsDialogsProps) {
  const { t } = useTranslation();
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');

  return (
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
      icon={<FolderPlus className="size-5 text-primary" />}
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
  );
}

export interface AtlasAddonsDialogsProps {
  isCreateProjectOpen: boolean;
  onCloseCreateProject: () => void;
  onCreateProject: (name: string, description: string) => void;
}
