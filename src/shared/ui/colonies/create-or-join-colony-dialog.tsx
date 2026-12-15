import React, { useRef, useState } from 'react';
import { Camera, Server, Globe, Lock, Plus, Link2 } from 'lucide-react';
import { Dialog, DialogContent } from '@/shared/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/ui/tabs';
import {
  FormActions,
  FormDialogHeader,
  FormField,
  FormInput,
} from '@/shared/ui/form-dialog';
import { toast } from 'sonner';
import { cn } from '@/shared/utils';

export interface CreateOrJoinColonyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newServerName?: string;
  setNewServerName?: (val: string) => void;
  newServerDesc?: string;
  setNewServerDesc?: (val: string) => void;
  newServerIconUrl?: string;
  setNewServerIconUrl?: (val: string) => void;
  isPublic?: boolean;
  setIsPublic?: (val: boolean) => void;
  joinInviteCode: string;
  setJoinInviteCode: (val: string) => void;
  isJoiningServer?: boolean;
  isJoiningHub?: boolean;
  onCreateServerSubmit?: (e: React.FormEvent) => void;
  onCreateHubSubmit?: (e: React.FormEvent) => void;
  onJoinServer?: () => void;
  onJoinHub?: () => void;
  t: (key: string, params?: Record<string, any>) => string;

  // Backward-compatible props
  newHubName?: string;
  setNewHubName?: (val: string) => void;
  newHubDesc?: string;
  setNewHubDesc?: (val: string) => void;
  newHubIconUrl?: string;
  setNewHubIconUrl?: (val: string) => void;
}

export function CreateOrJoinColonyDialog({
  open,
  onOpenChange,
  newServerName,
  setNewServerName,
  newServerDesc,
  setNewServerDesc,
  newServerIconUrl,
  setNewServerIconUrl,
  isPublic,
  setIsPublic,
  joinInviteCode,
  setJoinInviteCode,
  isJoiningServer,
  isJoiningHub,
  onCreateServerSubmit,
  onCreateHubSubmit,
  onJoinServer,
  onJoinHub,
  t,
  newHubName,
  setNewHubName,
  newHubDesc,
  setNewHubDesc,
  newHubIconUrl,
  setNewHubIconUrl,
}: CreateOrJoinColonyDialogProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [internalIsPublic, setInternalIsPublic] = useState(true);

  const serverName = newServerName ?? newHubName ?? '';
  const setServerName = setNewServerName ?? setNewHubName ?? (() => {});
  const serverDesc = newServerDesc ?? newHubDesc ?? '';
  const setServerDesc = setNewServerDesc ?? setNewHubDesc ?? (() => {});
  const serverIconUrl = newServerIconUrl ?? newHubIconUrl ?? '';
  const setServerIconUrl = setNewServerIconUrl ?? setNewHubIconUrl ?? (() => {});
  const isJoining = isJoiningServer ?? isJoiningHub ?? false;
  const isColonyPublic = isPublic !== undefined ? isPublic : internalIsPublic;
  const handleSetIsPublic = setIsPublic || setInternalIsPublic;
  const handleSubmit = onCreateServerSubmit ?? onCreateHubSubmit ?? (() => {});
  const handleJoin = onJoinServer ?? onJoinHub ?? (() => {});

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <Tabs defaultValue="create" className="w-full">
          <FormDialogHeader
            icon={<Server className="size-5 text-primary" />}
            title={t('Buat Colony')}
            description={t('Buat colony baru untuk proyek Anda atau gabung ke colony lain menggunakan kode/link undangan.')}
          >
            <TabsList className="mt-2 grid h-auto w-full grid-cols-2 gap-1 rounded-xl border border-border/60 bg-muted/50 p-1">
              <TabsTrigger
                value="create"
                className="h-9 gap-1.5 rounded-lg text-xs font-semibold text-muted-foreground transition-all duration-200 hover:text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md data-[state=active]:hover:text-primary-foreground"
              >
                <Plus className="size-3.5" />
                {t('Buat Colony Baru')}
              </TabsTrigger>
              <TabsTrigger
                value="join"
                className="h-9 gap-1.5 rounded-lg text-xs font-semibold text-muted-foreground transition-all duration-200 hover:text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md data-[state=active]:hover:text-primary-foreground"
              >
                <Link2 className="size-3.5" />
                {t('Gabung via Link/Kode')}
              </TabsTrigger>
            </TabsList>
          </FormDialogHeader>

          <TabsContent value="create" className="animate-in fade-in duration-200">
            <form onSubmit={handleSubmit}>
              <div className="grid gap-3 py-3">
                {/* Server Picture Uploader */}
                <div className="flex flex-col items-center justify-center pb-1">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 5 * 1024 * 1024) {
                        toast.error(t('Ukuran file maksimal 5 MB.'));
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = (event) => {
                        const res = event.target?.result as string;
                        if (res) setServerIconUrl(res);
                      };
                      reader.readAsDataURL(file);
                    }}
                    accept="image/*"
                    className="hidden"
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="relative group/avatar size-20 rounded-[20px] border-2 border-dashed border-primary/40 hover:border-primary flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-all bg-primary/5 hover:bg-primary/10"
                    title={t('Unggah Foto Colony')}
                  >
                    {serverIconUrl ? (
                      <img src={serverIconUrl} alt="Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-muted-foreground group-hover/avatar:text-primary transition-colors">
                        <Camera className="size-6 mb-1 text-primary opacity-80 group-hover/avatar:opacity-100" />
                        <span className="text-xss font-bold label-caps text-primary/80 group-hover/avatar:text-primary">{t('Unggah')}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-2xs text-muted-foreground mt-1.5">{t('Pilih ikon atau logo untuk colony Anda (opsional)')}</p>
                </div>

                <FormField label={t('Nama Colony')}>
                  <FormInput
                    value={serverName}
                    onChange={(e) => setServerName(e.target.value)}
                    placeholder={t('contoh: Komunitas AI & Bot / Proyek Alpha')}
                    required
                    autoFocus
                  />
                </FormField>

                <FormField label={t('Deskripsi (Opsional)')}>
                  <FormInput
                    value={serverDesc}
                    onChange={(e) => setServerDesc(e.target.value)}
                    placeholder={t('Ruang diskusi untuk alur kerja dan bot...')}
                  />
                </FormField>

                {/* Colony Visibility: Public vs Private */}
                <FormField label={t('Visibilitas Colony')} className="pt-0.5">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSetIsPublic(true)}
                      className={cn(
                        'flex items-center gap-2.5 p-2.5 rounded-xl border text-left cursor-pointer transition-all',
                        isColonyPublic
                          ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/40'
                          : 'border-border/70 bg-card text-muted-foreground hover:border-border hover:bg-muted/40'
                      )}
                    >
                      <Globe className={cn('size-4 shrink-0', isColonyPublic ? 'text-primary' : 'text-muted-foreground')} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-tight">{t('Publik')}</div>
                        <div className="text-xss text-muted-foreground leading-tight line-clamp-1">{t('Muncul di Jelajahi')}</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSetIsPublic(false)}
                      className={cn(
                        'flex items-center gap-2.5 p-2.5 rounded-xl border text-left cursor-pointer transition-all',
                        !isColonyPublic
                          ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary/40'
                          : 'border-border/70 bg-card text-muted-foreground hover:border-border hover:bg-muted/40'
                      )}
                    >
                      <Lock className={cn('size-4 shrink-0', !isColonyPublic ? 'text-primary' : 'text-muted-foreground')} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold leading-tight">{t('Privat')}</div>
                        <div className="text-xss text-muted-foreground leading-tight line-clamp-1">{t('Hanya via tautan/kode')}</div>
                      </div>
                    </button>
                  </div>
                </FormField>
              </div>

              <FormActions
                onCancel={() => onOpenChange(false)}
                cancelLabel={t('Batal')}
                submitLabel={t('Buat Colony')}
              />
            </form>
          </TabsContent>

          <TabsContent value="join" className="animate-in fade-in duration-200">
            <div className="grid gap-3 py-3">
              <FormField
                label={t('Kode Undangan atau Blueprint Template')}
                hint={t('Tempel link undangan anggota atau kode template (tpl-...) untuk menduplikasi blueprint channel & peran komunitas.')}
              >
                <FormInput
                  value={joinInviteCode}
                  onChange={(e) => setJoinInviteCode(e.target.value)}
                  placeholder={t('contoh: inv_9f2a1b atau tpl-k9x2m1...')}
                  autoFocus
                />
              </FormField>
            </div>

            <FormActions
              onCancel={() => onOpenChange(false)}
              cancelLabel={t('Batal')}
              submitLabel={isJoining ? t('Bergabung...') : t('Gabung Colony')}
              submitType="button"
              submitDisabled={isJoining || !joinInviteCode.trim()}
              onSubmit={handleJoin}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

// Backward-compatible alias
export const CreateOrJoinServerDialog = CreateOrJoinColonyDialog;
export type CreateOrJoinServerDialogProps = CreateOrJoinColonyDialogProps;
export const CreateOrJoinHubDialog = CreateOrJoinColonyDialog;
export type CreateOrJoinHubDialogProps = CreateOrJoinColonyDialogProps;
