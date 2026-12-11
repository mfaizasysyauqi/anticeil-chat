import { useState, useRef, useEffect } from 'react';
import {
  SettingsPageHeader,
  SettingsCard,
  SettingsButton,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import type { Colony, ColonySticker } from '@/features/chat/domain/entities/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { StickerBoostBanner } from '@/features/colony-settings/presentation/components/tabs/stickers/sticker-boost-banner';
import { StickerBoostTiers } from '@/features/colony-settings/presentation/components/tabs/stickers/sticker-boost-tiers';
import { StickerSlotGrid } from '@/features/colony-settings/presentation/components/tabs/stickers/sticker-slot-grid';

interface StickersTabProps {
  activeColony: Colony;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onNavigateSection?: (section: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function StickersTab({
  activeColony,
  onUpdateColony,
  onNavigateSection,
  t,
}: StickersTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [stickers, setStickers] = useState<ColonySticker[]>(
    activeColony.stickers || [],
  );
  const [editingStickerId, setEditingStickerId] = useState<string | null>(null);
  const [editingStickerName, setEditingStickerName] = useState('');

  useEffect(() => {
    let isMounted = true;
    const fetchStickers = async () => {
      try {
        const dbStickers = await colonyApi.getServerStickers(activeColony.id);
        if (isMounted && Array.isArray(dbStickers) && dbStickers.length > 0) {
          const mapped: ColonySticker[] = dbStickers.map((s) => ({
            id: s.id,
            name: s.name,
            url: s.url,
          }));
          setStickers(mapped);
        }
      } catch (err) {
        console.error('Failed to load colony stickers:', err);
      }
    };
    fetchStickers();
    return () => {
      isMounted = false;
    };
  }, [activeColony.id]);

  const boostTier = activeColony.boostTier || 0;

  // Base 5 slots; Colony Boost Levels unlock 30 (Lv1), 60 (Lv2), 120 (Lv3)
  const totalSlots =
    boostTier >= 3 ? 120 : boostTier === 2 ? 60 : boostTier === 1 ? 30 : 5;
  const availableSlots = Math.max(0, totalSlots - stickers.length);

  const handleUploadSticker = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (stickers.length >= totalSlots) {
      toast.error(t('Batas slot stiker untuk tingkat saat ini telah penuh.'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error(t('Ukuran stiker maksimal 512 KB / 2 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const url = e.target?.result as string;
      if (url) {
        const rawName = file.name.split('.')[0] || 'sticker';
        const cleanName = rawName.replace(/[^a-zA-Z0-9_ -]/g, '').slice(0, 30);

        try {
          const created = await colonyApi.addServerSticker(activeColony.id, {
            name: cleanName,
            url,
          });

          const newSticker: ColonySticker = {
            id: created?.id || `sticker_${Date.now()}`,
            name: cleanName,
            url,
          };
          const next = [...stickers, newSticker];
          setStickers(next);
          await onUpdateColony(activeColony.id, { stickers: next });
          toast.success(t('Stiker "{{name}}" berhasil diunggah! 🎨', { name: newSticker.name }));
        } catch {
          toast.error(t('Gagal mengunggah stiker ke colony.'));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRenameSticker = async (sticker: ColonySticker) => {
    const clean = editingStickerName.replace(/[^a-zA-Z0-9_ -]/g, '').trim().slice(0, 30);
    if (!clean) {
      toast.error(t('Nama stiker tidak boleh kosong.'));
      return;
    }
    try {
      await colonyApi.updateServerSticker(activeColony.id, sticker.id, { name: clean });
      const next = stickers.map((s) => (s.id === sticker.id ? { ...s, name: clean } : s));
      setStickers(next);
      await onUpdateColony(activeColony.id, { stickers: next });
      setEditingStickerId(null);
      toast.success(t('Nama stiker diperbarui menjadi "{{value}}".', { value: clean }));
    } catch {
      toast.error(t('Gagal memperbarui nama stiker.'));
    }
  };

  const handleDeleteSticker = async (sticker: ColonySticker) => {
    try {
      await colonyApi.deleteServerSticker(activeColony.id, sticker.id);
      const next = stickers.filter((s) => s.id !== sticker.id);
      setStickers(next);
      await onUpdateColony(activeColony.id, { stickers: next });
      toast.success(t('Stiker "{{name}}" dihapus.', { name: sticker.name }));
    } catch {
      toast.error(t('Gagal menghapus stiker.'));
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/png,image/apng,image/gif,image/webp"
        onChange={(e) => {
          handleUploadSticker(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      <SettingsPageHeader title={t('Stickers')} />

      {/* Top Banner: Get Boosted */}
      <StickerBoostBanner onNavigateSection={onNavigateSection} t={t} />

      {/* Progression Timeline */}
      <div className="relative pl-6 pt-2 space-y-8 before:absolute before:left-2.5 before:top-4 before:bottom-4 before:w-px before:bg-border">
        {/* TIER 0: FREE SLOTS */}
        <div className="relative space-y-3">
          <div className="absolute -left-6 top-1 size-5 rounded-full border border-primary bg-background text-primary flex items-center justify-center text-xss font-bold">
            ✓
          </div>

          <div>
            <h4 className="text-sm font-bold text-foreground">
              {t('No Colony Boost')}
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t(
                'No one has bestowed Boosts to this colony yet. See if any members would kindly bless your colony for colony-wide Boost Perks!',
              )}
            </p>
          </div>

          <SettingsCard padding="md" className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-foreground">
                  {t('Free Slots')}
                </span>
                <span className="text-xs text-muted-foreground ml-2">
                  {availableSlots} {t('of 5 slots available')}
                </span>
              </div>

              <SettingsButton
                variant="primary"
                onClick={() => fileInputRef.current?.click()}
              >
                {t('Upload Sticker')}
              </SettingsButton>
            </div>

            <StickerSlotGrid
              stickers={stickers}
              editingStickerId={editingStickerId}
              editingStickerName={editingStickerName}
              setEditingStickerName={setEditingStickerName}
              setEditingStickerId={setEditingStickerId}
              onRenameSticker={handleRenameSticker}
              onDeleteSticker={handleDeleteSticker}
              onUploadClick={() => fileInputRef.current?.click()}
              t={t}
            />
          </SettingsCard>
        </div>

        <StickerBoostTiers onNavigateSection={onNavigateSection} t={t} />
      </div>
    </div>
  );
}
