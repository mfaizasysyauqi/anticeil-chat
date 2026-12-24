import React, { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { uploadMediaToR2 } from '@/shared/utils/upload';
import { useTranslation } from '@/core/i18n/index';
import { questsApi, type QuestItem } from '@/features/quests/data/datasources/quests-api';

export interface UseQuestsAdminOptions {
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  isAdmin: boolean;
  setQuests: React.Dispatch<React.SetStateAction<QuestItem[]>>;
}

export function useQuestsAdmin({ currentUser, requireAuth, isAdmin, setQuests }: UseQuestsAdminOptions) {
  const { t } = useTranslation();
  const [isQuestModalOpen, setIsQuestModalOpen] = useState(false);
  const [editingQuest, setEditingQuest] = useState<QuestItem | null>(null);
  const [isSubmittingQuest, setIsSubmittingQuest] = useState(false);
  const [questCoverFile, setQuestCoverFile] = useState<File | null>(null);
  const [questCoverPreview, setQuestCoverPreview] = useState<string>('');
  useEffect(() => {
    return () => {
      if (questCoverPreview.startsWith('blob:')) URL.revokeObjectURL(questCoverPreview);
    };
  }, [questCoverPreview]);
  const questFileInputRef = useRef<HTMLInputElement>(null);

  const [questForm, setQuestForm] = useState(() => ({
    title: '',
    subtitle: '',
    category: 'activity' as 'activity' | 'game' | 'social' | 'profile',
    promoter: 'Anticeil Activities',
    coverUrl: '',
    badge: t('Baru'),
    rewardDew: 50,
    target: 5,
    unit: t('kali'),
    actionLabel: t('Mulai'),
    appId: '',
  }));

  const updateQuestMutation = useMutation({
    mutationFn: (params: { id: string; payload: Parameters<typeof questsApi.updateQuest>[1] }) =>
      questsApi.updateQuest(params.id, params.payload),
  });

  const createQuestMutation = useMutation({
    mutationFn: (payload: Parameters<typeof questsApi.createQuest>[0]) =>
      questsApi.createQuest(payload),
  });

  const deleteQuestMutation = useMutation({
    mutationFn: (questId: string) => questsApi.deleteQuest(questId),
  });

  const handleOpenCreateQuest = () => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenCreateQuest(),
        t('Tambah Quest'),
        t('Masuk ke Anticeil untuk menambahkan quest baru ke Database.'),
      );
      return;
    }
    if (!isAdmin) {
      toast.error(t('Hanya akun admin yang dapat menambahkan quest'));
      return;
    }
    setEditingQuest(null);
    setQuestCoverFile(null);
    setQuestCoverPreview('');
    setQuestForm({
      title: '',
      subtitle: '',
      category: 'activity',
      promoter: 'Anticeil Community',
      coverUrl: '',
      badge: t('Baru'),
      rewardDew: 50,
      target: 5,
      unit: t('kali'),
      actionLabel: t('Mulai'),
      appId: '',
    });
    setIsQuestModalOpen(true);
  };

  const handleOpenEditQuest = (quest: QuestItem) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenEditQuest(quest),
        t('Edit Quest'),
        t('Masuk ke Anticeil untuk mengedit quest di Database.'),
      );
      return;
    }
    if (!isAdmin) {
      toast.error(t('Hanya akun admin yang dapat mengedit quest'));
      return;
    }
    setEditingQuest(quest);
    setQuestCoverFile(null);
    setQuestCoverPreview(quest.coverUrl || '');
    setQuestForm({
      title: quest.title,
      subtitle: quest.subtitle,
      category: quest.category || 'activity',
      promoter: quest.promoter,
      coverUrl: quest.coverUrl || '',
      badge: quest.badge || '',
      rewardDew: quest.rewardDew || 50,
      target: quest.target || 1,
      unit: quest.unit || 'kali',
      actionLabel: quest.actionLabel || 'Mulai',
      appId: quest.appId || '',
    });
    setIsQuestModalOpen(true);
  };

  const handleQuestFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(t('Hanya file gambar (JPG, PNG, WebP, GIF) yang diperbolehkan'));
      return;
    }
    setQuestCoverFile(file);
    const objectUrl = URL.createObjectURL(file);
    setQuestCoverPreview(objectUrl);
  };

  const handleRemoveQuestCover = () => {
    setQuestCoverFile(null);
    setQuestCoverPreview('');
    setQuestForm((f) => ({ ...f, coverUrl: '' }));
    if (questFileInputRef.current) {
      questFileInputRef.current.value = '';
    }
  };

  const handleSaveQuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questForm.title.trim()) {
      toast.error(t('Judul quest tidak boleh kosong'));
      return;
    }
    if (!questCoverFile && !questCoverPreview.trim()) {
      toast.error(t('Silakan pilih file gambar cover'));
      return;
    }

    setIsSubmittingQuest(true);
    try {
      let finalCoverUrl = questForm.coverUrl || questCoverPreview;

      if (questCoverFile) {
        const uploadRes = await uploadMediaToR2(questCoverFile, `quest_${Date.now()}`);
        if (uploadRes.url) {
          finalCoverUrl = uploadRes.url;
        }
      }

      const payload = {
        ...questForm,
        coverUrl: finalCoverUrl,
      };

      if (editingQuest) {
        const res = await updateQuestMutation.mutateAsync({ id: editingQuest.id, payload });
        if (res.success && res.quest) {
          setQuests((prev) => prev.map((q) => (q.id === editingQuest.id ? res.quest! : q)));
          toast.success(res.message || t('Quest berhasil diperbarui'));
          setIsQuestModalOpen(false);
          setEditingQuest(null);
          setQuestCoverFile(null);
          setQuestCoverPreview('');
        } else {
          toast.error(res.message || t('Gagal memperbarui quest'));
        }
      } else {
        const res = await createQuestMutation.mutateAsync(payload);
        if (res.success && res.quest) {
          setQuests((prev) => [res.quest!, ...prev]);
          toast.success(res.message || t('Quest baru berhasil ditambahkan'));
          setIsQuestModalOpen(false);
          setEditingQuest(null);
          setQuestCoverFile(null);
          setQuestCoverPreview('');
        } else {
          toast.error(res.message || t('Gagal membuat quest'));
        }
      }
    } catch {
      toast.error(t('Terjadi kesalahan koneksi'));
    } finally {
      setIsSubmittingQuest(false);
    }
  };

  const handleDeleteQuest = async (e: React.MouseEvent, questId: string) => {
    e.stopPropagation();
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleDeleteQuest(e, questId),
        t('Hapus Quest'),
        t('Masuk ke Anticeil untuk menghapus quest dari Database.'),
      );
      return;
    }
    if (!isAdmin) {
      toast.error(t('Hanya akun admin yang dapat menghapus quest'));
      return;
    }
    if (!window.confirm(t('Hapus quest ini dari database?'))) return;
    try {
      const res = await deleteQuestMutation.mutateAsync(questId);
      if (res.success) {
        setQuests((prev) => prev.filter((q) => q.id !== questId));
        toast.success(res.message || t('Quest berhasil dihapus'));
      } else {
        toast.error(res.message || t('Gagal menghapus quest'));
      }
    } catch {
      toast.error(t('Gagal menghapus quest'));
    }
  };

  return {
    isQuestModalOpen,
    setIsQuestModalOpen,
    editingQuest,
    isSubmittingQuest,
    questCoverFile,
    questCoverPreview,
    questFileInputRef,
    questForm,
    setQuestForm,
    handleOpenCreateQuest,
    handleOpenEditQuest,
    handleQuestFileChange,
    handleRemoveQuestCover,
    handleSaveQuest,
    handleDeleteQuest,
  };
}
