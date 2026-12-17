import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { Colony, ColonyChannel } from '@/core/types';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import { saveStoredColonies } from '@/shared/contracts/colonies/colony';
import { toast } from 'sonner';

interface UseColonyEditModalsOptions {
  colonies: Colony[];
  setColonies: React.Dispatch<React.SetStateAction<Colony[]>>;
  channels: ColonyChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useColonyEditModals({
  colonies,
  setColonies,
  channels,
  setChannels,
  setActiveColonyId,
  setActiveChannelId,
  t,
}: UseColonyEditModalsOptions) {
  // Edit Server Modal
  const [colonyToEdit, setColonyToEdit] = useState<Colony | null>(null);
  const [editHubName, setEditHubName] = useState('');
  const [editHubDesc, setEditHubDesc] = useState('');

  // Delete Server Modal
  const [colonyToDelete, setColonyToDelete] = useState<Colony | null>(null);

  const updateMutation = useMutation({
    mutationFn: (params: { id: string; updates: { name: string; description?: string } }) =>
      colonyApi.updateColony(params.id, params.updates),
  });

  const deleteMutation = useMutation({
    mutationFn: (colonyId: string) => colonyApi.deleteColony(colonyId),
  });

  const leaveMutation = useMutation({
    mutationFn: (colonyId: string) => colonyApi.leaveColony(colonyId),
  });

  // Open Edit Hub
  const handleOpenEditColony = (hub: Colony) => {
    setColonyToEdit(hub);
    setEditHubName(hub.name);
    setEditHubDesc(hub.description || '');
  };

  // Edit Server Submit
  const handleEditHubSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colonyToEdit || !editHubName.trim()) return;

    const newName = editHubName.trim();
    try {
      const updated = await updateMutation.mutateAsync({
        id: colonyToEdit.id,
        updates: {
          name: newName,
          description: editHubDesc.trim() || undefined,
        },
      });
      const updatedHubs = colonies.map((h) => (h.id === updated.id ? { ...h, ...updated } : h));
      setColonies(updatedHubs);
      saveStoredColonies(updatedHubs);
      setColonyToEdit(null);
      toast.success(t('Nama colony berhasil diperbarui!'));
    } catch (err) {
      console.warn('updateColony failed', err);
      toast.error(t('Gagal memperbarui colony. Coba lagi.'));
    }
  };

  // Delete Server Confirm
  const handleDeleteHubConfirm = async () => {
    if (!colonyToDelete) return;
    if (colonyToDelete.id === 'anticeil') {
      toast.error(t('Colony default tidak dapat dihapus.'));
      setColonyToDelete(null);
      return;
    }

    try {
      await deleteMutation.mutateAsync(colonyToDelete.id);
    } catch (err) {
      console.warn('API deleteColony error', err);
      toast.error(t('Gagal menghapus colony. Coba lagi.'));
      return;
    }

    const updatedHubs = colonies.filter((h) => h.id !== colonyToDelete.id);
    setColonies(updatedHubs);
    saveStoredColonies(updatedHubs);

    setChannels((prev) => prev.filter((c) => c.colonyId !== colonyToDelete.id));
    setActiveColonyId('anticeil');

    // Cascade clean assignments tied to deleted colony
    try {
      window.dispatchEvent(new CustomEvent('anticeil_colony_deleted', { detail: { colonyId: colonyToDelete.id } }));
    } catch {}

    const firstDm = channels.find((c) => c.category === 'DIRECT MESSAGES');
    setActiveChannelId(firstDm?.id || '');

    setColonyToDelete(null);
    toast.success(t('Colony berhasil dihapus!'));
  };

  const [colonyToLeave, setColonyToLeave] = useState<Colony | null>(null);

  // Leave Colony Confirm
  const handleLeaveHubConfirm = async () => {
    if (!colonyToLeave) return;
    if (colonyToLeave.id === 'anticeil') {
      toast.error(t('Colony default tidak dapat ditinggalkan.'));
      setColonyToLeave(null);
      return;
    }

    try {
      await leaveMutation.mutateAsync(colonyToLeave.id);
    } catch (err) {
      console.warn('API leaveColony error', err);
      toast.error(t('Gagal keluar dari colony. Coba lagi.'));
      return;
    }

    const updatedHubs = colonies.filter((h) => h.id !== colonyToLeave.id);
    setColonies(updatedHubs);
    saveStoredColonies(updatedHubs);

    setChannels((prev) => prev.filter((c) => c.colonyId !== colonyToLeave.id));
    setActiveColonyId('anticeil');

    const firstDm = channels.find((c) => c.category === 'DIRECT MESSAGES');
    setActiveChannelId(firstDm?.id || '');

    window.dispatchEvent(new CustomEvent('anticeil_unread_counts_dirty'));

    setColonyToLeave(null);
    toast.success(t('Berhasil keluar dari Colony.'));
  };

  return {
    colonyToEdit,
    setColonyToEdit,
    editHubName,
    setEditHubName,
    editHubDesc,
    setEditHubDesc,
    handleOpenEditColony,
    handleEditHubSubmit,
    colonyToDelete,
    setColonyToDelete,
    handleDeleteHubConfirm,
    colonyToLeave,
    setColonyToLeave,
    handleLeaveHubConfirm,
  };
}
