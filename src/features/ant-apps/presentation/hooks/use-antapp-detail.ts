import { useState, useEffect, useMemo, type ElementType, type Dispatch, type SetStateAction } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { FileText, ShieldCheck, HelpCircle } from 'lucide-react';
import { toast } from 'sonner';
import { isOfficialDeveloperUser } from '@/shared/utils/index';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import { ANT_APPS } from '@/shared/contracts/voice/voice-ant-apps';
import { antAppsApi } from '@/shared/api/ant-apps/ant-apps-api';
import { useTranslation } from '@/core/i18n/index';
import { uploadMediaToR2 } from '@/shared/utils/upload';
import { getAppCategoryLabel, resolveValidAppIcon } from '@/features/ant-apps/presentation/components/antapp-card';
import { rankAntApps } from '@/features/ant-apps/domain/usecases/rank-antapps';

export interface AppEditFormState {
  title: string;
  category: AntAppDefinition['category'];
  supportedLanguages: string;
  tagline: string;
  description: string;
  overviewLong: string;
  howToPlay: string;
  logoUrl: string;
  bannerImage: string;
  termsUrl: string;
  privacyUrl: string;
  supportUrl: string;
}

export interface AppLinkItem {
  label: string;
  url: string;
  icon: ElementType;
}

export interface UseAppDetailParams {
  app: AntAppDefinition;
  allApps?: AntAppDefinition[];
  colonies?: any[];
  currentUser?: any;
  onAppUpdated?: (updatedApp: AntAppDefinition) => void;
}

function buildEditFormState(app: AntAppDefinition): AppEditFormState {
  return {
    title: app.title || '',
    category: app.category || 'productivity',
    supportedLanguages: (app.supportedLanguages || ['Bahasa Indonesia', 'English (US)']).join(', '),
    tagline: app.tagline || '',
    description: app.description || '',
    overviewLong: app.overviewLong || app.description || '',
    howToPlay: app.howToPlay || '',
    logoUrl: app.logoUrl || '',
    bannerImage: app.bannerImage || '',
    termsUrl: app.termsUrl || '',
    privacyUrl: app.privacyUrl || '',
    supportUrl: app.supportUrl || '',
  };
}

export function useAntAppDetail({ app, allApps, colonies = [], currentUser, onAppUpdated }: UseAppDetailParams) {
  const { t } = useTranslation();
  const effectiveUser = useMemo(() => {
    if (currentUser && currentUser.email) return currentUser;
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('currentUser');
        if (stored) return JSON.parse(stored);
      }
    } catch {}
    return null;
  }, [currentUser]);

  const isAuthorizedAdmin = isOfficialDeveloperUser(effectiveUser);

  const [currentApp, setCurrentApp] = useState<AntAppDefinition>(app);
  const canEdit =
    isAuthorizedAdmin ||
    Boolean(
      currentApp.isCustom &&
        effectiveUser?.id &&
        (!(currentApp as any).creatorId || (currentApp as any).creatorId === effectiveUser.id),
    );
  const [isCopied, setIsCopied] = useState(false);

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [editForm, setEditForm] = useState<AppEditFormState>(() => buildEditFormState(app));

  const localInstalledCount = useMemo(() => {
    if (!Array.isArray(colonies)) return 0;
    return colonies.filter(
      (c) => Array.isArray(c?.installedAntApps) && c.installedAntApps.some((ia: any) => ia?.id === currentApp.id)
    ).length;
  }, [colonies, currentApp.id]);

  const appDetailQuery = useQuery({
    queryKey: ['antapp-detail', app.id],
    queryFn: async () => {
      const freshApp = await antAppsApi.getAppById(app.id);
      return freshApp ?? null;
    },
  });

  const updateAppMutation = useMutation({
    mutationFn: (params: {
      appId: string;
      updates: Parameters<typeof antAppsApi.updateApp>[1];
    }) => antAppsApi.updateApp(params.appId, params.updates),
  });

  useEffect(() => {
    setCurrentApp(app);
    setEditForm(buildEditFormState(app));
  }, [app, localInstalledCount]);

  useEffect(() => {
    const freshApp = appDetailQuery.data;
    if (freshApp) {
      setCurrentApp((prev) => ({ ...prev, ...freshApp }));
    }
  }, [appDetailQuery.data]);

  const displayColonyCount =
    typeof currentApp.colonyCount === 'number' ? currentApp.colonyCount : localInstalledCount;
  const colonyCountLabel = t('{{count}} Colony', { count: displayColonyCount });

  const AppIcon = resolveValidAppIcon(currentApp);

  const categoryLabel = getAppCategoryLabel(currentApp.category, t);

  const appLinks = useMemo(() => {
    const items: AppLinkItem[] = [];
    if (currentApp.termsUrl?.trim()) {
      items.push({ label: t('Ketentuan Layanan'), url: currentApp.termsUrl.trim(), icon: FileText });
    }
    if (currentApp.privacyUrl?.trim()) {
      items.push({ label: t('Kebijakan Privasi'), url: currentApp.privacyUrl.trim(), icon: ShieldCheck });
    }
    if (currentApp.supportUrl?.trim()) {
      items.push({ label: t('Pusat Bantuan'), url: currentApp.supportUrl.trim(), icon: HelpCircle });
    }
    return items;
  }, [currentApp.termsUrl, currentApp.privacyUrl, currentApp.supportUrl, t]);

  const handleUploadAsset = async (field: 'logoUrl' | 'bannerImage', file?: File) => {
    if (!file) return;
    const setLoading = field === 'logoUrl' ? setIsUploadingLogo : setIsUploadingBanner;
    setLoading(true);
    try {
      const res = await uploadMediaToR2(file);
      if (res.url) {
        setEditForm((prev) => ({ ...prev, [field]: res.url }));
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

  const appPool = allApps && allApps.length > 0 ? allApps : ANT_APPS;
  const relatedApps = rankAntApps(appPool.filter((a) => a.id !== currentApp.id)).slice(0, 3);

  const handleShare = () => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('app', currentApp.id);
      navigator.clipboard.writeText(url.toString()).then(() => {
        setIsCopied(true);
        toast.success(`Tautan ${currentApp.title} berhasil disalin ke clipboard!`);
        setTimeout(() => setIsCopied(false), 2000);
      });
    }
  };

  const handleSaveEdit = async () => {
    if (!canEdit) {
      toast.error(t('Akses ditolak: Hanya pemilik aplikasi atau akun resmi yang dapat mengedit metadata aplikasi.'));
      setIsEditDialogOpen(false);
      return;
    }
    setIsSaving(true);
    try {
      const langs = editForm.supportedLanguages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const updates: Partial<AntAppDefinition> = {
        title: editForm.title.trim() || currentApp.title,
        category: editForm.category as any,
        supportedLanguages: langs.length > 0 ? langs : currentApp.supportedLanguages,
        tagline: editForm.tagline.trim(),
        description: editForm.description.trim(),
        overviewLong: editForm.overviewLong.trim(),
        howToPlay: editForm.howToPlay.trim(),
        logoUrl: editForm.logoUrl.trim() || undefined,
        bannerImage: editForm.bannerImage.trim() || undefined,
        termsUrl: editForm.termsUrl.trim() || undefined,
        privacyUrl: editForm.privacyUrl.trim() || undefined,
        supportUrl: editForm.supportUrl.trim() || undefined,
      };

      const res = await updateAppMutation.mutateAsync({ appId: currentApp.id, updates });
      if (res.success) {
        const updated: AntAppDefinition = {
          ...currentApp,
          ...updates,
        };
        setCurrentApp(updated);
        onAppUpdated?.(updated);
        setIsEditDialogOpen(false);
        toast.success(t('Detail {{title}} berhasil disimpan!', { title: updated.title }));
      } else {
        toast.error(t('Gagal menyimpan perubahan ke database'));
      }
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan perubahan'));
    } finally {
      setIsSaving(false);
    }
  };

  return {
    currentApp,
    canEdit,
    isCopied,
    isEditDialogOpen,
    setIsEditDialogOpen,
    isSaving,
    isUploadingLogo,
    isUploadingBanner,
    editForm,
    setEditForm,
    handleUploadAsset,
    colonyCountLabel,
    AppIcon,
    categoryLabel,
    appLinks,
    relatedApps,
    handleShare,
    handleSaveEdit,
  };
}

export type AntAppDetailModel = ReturnType<typeof useAntAppDetail>;
export type AppEditFormSetter = Dispatch<SetStateAction<AppEditFormState>>;
