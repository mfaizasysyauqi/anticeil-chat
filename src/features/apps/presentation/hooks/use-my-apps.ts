import { useState, type Dispatch, type SetStateAction } from 'react';
import { Gamepad2, Tv, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { uploadMediaToR2 } from '@/shared/utils/upload';
import { resolveCssVarHex } from '@/shared/utils/color';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { appsApi } from '@/features/apps/data/datasources/apps-api';
import { resolveValidAppIcon } from '@/features/apps/presentation/components/activity-card';
import { EMPTY_APP_FORM, type AppFormState } from '@/features/apps/presentation/components/app-form-modal';
import { MY_APPS_STORAGE_KEY } from '@/features/apps/presentation/components/apps-view-data';

export interface UseMyAppsParams {
  currentUser?: any;
}

export interface UseMyAppsResult {
  myApps: VoiceAppDefinition[];
  setMyApps: Dispatch<SetStateAction<VoiceAppDefinition[]>>;
  saveMyApps: (apps: VoiceAppDefinition[]) => void;
  isCreateModalOpen: boolean;
  setIsCreateModalOpen: (open: boolean) => void;
  editingAppId: string | null;
  setEditingAppId: (id: string | null) => void;
  createForm: AppFormState;
  setCreateForm: Dispatch<SetStateAction<AppFormState>>;
  isUploadingLogo: boolean;
  isUploadingBanner: boolean;
  openCreateModal: () => void;
  openEditModal: (app: any) => void;
  handleUploadAsset: (field: 'logoUrl' | 'bannerImage', file?: File) => Promise<void>;
  handleCreateApp: (e: React.FormEvent) => void;
  handleToggleVisibility: (appId: string) => void;
  handleDeleteCustomApp: (appId: string) => void;
}

export function useMyApps({ currentUser }: UseMyAppsParams): UseMyAppsResult {
  const { t } = useTranslation();
  const [myApps, setMyApps] = useState<VoiceAppDefinition[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(MY_APPS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            return parsed.map((item) => ({
              ...item,
              icon: resolveValidAppIcon(item),
            }));
          }
        }
      } catch {}
    }
    return [];
  });

  const saveMyApps = (apps: VoiceAppDefinition[]) => {
    const sanitized = apps.map((item) => ({
      ...item,
      icon: resolveValidAppIcon(item),
    }));
    setMyApps(sanitized);
    try {
      const serializable = sanitized.map(({ icon: _icon, ...rest }) => rest);
      localStorage.setItem(MY_APPS_STORAGE_KEY, JSON.stringify(serializable));
    } catch {}
  };

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState<AppFormState>(EMPTY_APP_FORM);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);

  const openCreateModal = () => {
    setEditingAppId(null);
    setCreateForm(EMPTY_APP_FORM);
    setIsCreateModalOpen(true);
  };

  const openEditModal = (app: any) => {
    setEditingAppId(app.id);
    setCreateForm({
      title: app.title || '',
      description: app.description || '',
      category: (app.category === 'game' || app.category === 'entertainment' ? app.category : 'productivity') as
        | 'productivity'
        | 'game'
        | 'entertainment',
      launchUrl: app.launchUrl || '',
      visibility: (app.visibility === 'public' ? 'public' : 'private') as 'private' | 'public',
      logoUrl: app.logoUrl || '',
      bannerImage: app.bannerImage || '',
      termsUrl: app.termsUrl || '',
      privacyUrl: app.privacyUrl || '',
      supportUrl: app.supportUrl || '',
    });
    setIsCreateModalOpen(true);
  };

  const handleUploadAsset = async (field: 'logoUrl' | 'bannerImage', file?: File) => {
    if (!file) return;
    const setLoading = field === 'logoUrl' ? setIsUploadingLogo : setIsUploadingBanner;
    setLoading(true);
    try {
      const res = await uploadMediaToR2(file);
      if (res.url) {
        setCreateForm((prev) => ({ ...prev, [field]: res.url }));
        toast.success(field === 'logoUrl' ? t('Logo aplikasi berhasil diunggah') : t('Banner aplikasi berhasil diunggah'));
      } else {
        toast.error(t('Gagal mengunggah gambar'));
      }
    } catch {
      toast.error(t('Gagal mengunggah gambar'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.title.trim()) {
      toast.error(t('Nama aplikasi harus diisi'));
      return;
    }

    const cleanDesc = createForm.description.trim() || t('Aplikasi kustom buatan Anda');
    const cleanIcon = createForm.category === 'game' ? Gamepad2 : createForm.category === 'entertainment' ? Tv : Sparkles;

    if (editingAppId) {
      const updated = myApps.map((a: any) => {
        if (a.id !== editingAppId) return a;
        const nextApp = {
          ...a,
          title: createForm.title.trim(),
          category: createForm.category,
          icon: cleanIcon,
          tagline: cleanDesc,
          description: cleanDesc,
          overviewLong: cleanDesc,
          visibility: createForm.visibility,
          badge: createForm.visibility === 'public' ? (a.isVerified ? t('VERIFIED') : t('KOMUNITAS')) : t('PRIVATE'),
          launchUrl: createForm.launchUrl.trim() || undefined,
          logoUrl: createForm.logoUrl.trim() || undefined,
          bannerImage: createForm.bannerImage.trim() || undefined,
          termsUrl: createForm.termsUrl.trim() || undefined,
          privacyUrl: createForm.privacyUrl.trim() || undefined,
          supportUrl: createForm.supportUrl.trim() || undefined,
        };
        appsApi.updateApp(editingAppId, nextApp).catch(() => {});
        return nextApp;
      });
      saveMyApps(updated);
      setIsCreateModalOpen(false);
      setEditingAppId(null);
      setCreateForm(EMPTY_APP_FORM);
      toast.success(t('Aplikasi berhasil diperbarui!'));
      return;
    }

    const newAppId = `custom-app-${Date.now()}`;
    const newApp: any = {
      id: newAppId,
      title: createForm.title.trim(),
      developer: currentUser?.name || currentUser?.username || t('Anda'),
      category: createForm.category,
      bannerGradient: 'from-primary via-accent-indigo to-accent-purple',
      bannerImage: createForm.bannerImage.trim() || undefined,
      logoUrl: createForm.logoUrl.trim() || undefined,
      iconBg: 'bg-primary/10 border border-primary/20',
      iconColor: 'text-primary',
      icon: cleanIcon,
      tagline: cleanDesc,
      description: cleanDesc,
      accentColor: resolveCssVarHex('--primary', '#026fe4'),
      badge: createForm.visibility === 'public' ? t('KOMUNITAS') : t('PRIVATE'),
      colonyCount: 0,
      supportedLanguages: ['Bahasa Indonesia', 'English (US)'],
      screenshots: createForm.bannerImage.trim() ? [createForm.bannerImage.trim()] : [],
      overviewLong: cleanDesc,
      visibility: createForm.visibility,
      isVerified: false,
      isCustom: true,
      launchUrl: createForm.launchUrl.trim() || undefined,
      termsUrl: createForm.termsUrl.trim() || undefined,
      privacyUrl: createForm.privacyUrl.trim() || undefined,
      supportUrl: createForm.supportUrl.trim() || undefined,
    };

    const updated = [newApp, ...myApps];
    saveMyApps(updated);
    appsApi.registerApp(newApp).catch(() => {});
    setIsCreateModalOpen(false);
    setCreateForm(EMPTY_APP_FORM);
    toast.success(t('Aplikasi berhasil dibuat!'));
  };

  const handleToggleVisibility = (appId: string) => {
    const updated = myApps.map((a: any) => {
      if (a.id === appId) {
        const nextVis = a.visibility === 'public' ? 'private' : 'public';
        const nextBadge = nextVis === 'public' ? (a.isVerified ? 'VERIFIED' : t('KOMUNITAS')) : t('PRIVATE');
        appsApi.updateApp(appId, { visibility: nextVis, badge: nextBadge }).catch(() => {});
        return {
          ...a,
          visibility: nextVis,
          badge: nextBadge,
        };
      }
      return a;
    });
    saveMyApps(updated);
    toast.info(t('Visibilitas aplikasi berhasil diperbarui'));
  };

  const handleDeleteCustomApp = (appId: string) => {
    const updated = myApps.filter((a) => a.id !== appId);
    saveMyApps(updated);
    appsApi.deleteApp(appId).catch(() => {});
    toast.success(t('Aplikasi berhasil dihapus'));
  };

  return {
    myApps,
    setMyApps,
    saveMyApps,
    isCreateModalOpen,
    setIsCreateModalOpen,
    editingAppId,
    setEditingAppId,
    createForm,
    setCreateForm,
    isUploadingLogo,
    isUploadingBanner,
    openCreateModal,
    openEditModal,
    handleUploadAsset,
    handleCreateApp,
    handleToggleVisibility,
    handleDeleteCustomApp,
  };
}
