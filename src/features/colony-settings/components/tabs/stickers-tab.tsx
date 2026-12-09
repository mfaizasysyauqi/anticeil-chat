import React, { useState, useRef, useEffect } from 'react';
import {
  Lock,
  Trash2,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsCard,
  SettingsButton,
  SettingsInput,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';
import type { Colony, ColonySticker } from '@/chat/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';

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
      <SettingsCard tone="primary" padding="lg" className="relative overflow-hidden">
        <div className="relative z-10 max-w-xl text-center mx-auto space-y-3">
          <h3 className="text-xl font-extrabold tracking-tight text-foreground">
            {t('Get Boosted')}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed max-w-md mx-auto">
            {t(
              'Enjoy more stickers and other perks by boosting your colony to Level 1. Each Level unlocks more sticker slots and new benefits for everyone.',
            )}
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <SettingsButton
              variant="primary"
              size="default"
              onClick={() => onNavigateSection?.('boost')}
              className="px-5"
            >
              {t('Boost Colony')}
            </SettingsButton>
            <SettingsButton
              variant="outline"
              size="default"
              onClick={() =>
                toast.info(t('Colony Boosting membuka slot stiker ekstra.'))
              }
            >
              {t('Learn More')}
            </SettingsButton>
          </div>
        </div>
      </SettingsCard>

      {/* Progression Timeline */}
      <div className="relative pl-6 pt-2 space-y-8 before:absolute before:left-2.5 before:top-4 before:bottom-4 before:w-px before:bg-border">
        {/* TIER 0: FREE SLOTS */}
        <div className="relative space-y-3">
          <div className="absolute -left-6 top-1 size-5 rounded-full border border-primary bg-background text-primary flex items-center justify-center text-[10px] font-bold">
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

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[0, 1, 2, 3, 4].map((slotIdx) => {
                const sticker = stickers[slotIdx];
                return (
                  <div
                    key={slotIdx}
                    className="h-28 rounded-xl border border-border bg-transparent flex flex-col items-center justify-center p-2 relative group overflow-hidden hover:border-foreground/45 transition-colors"
                  >
                    {sticker ? (
                      <>
                        <img
                          src={sticker.url}
                          alt={sticker.name}
                          className="w-12 h-12 object-contain mb-1 transition-transform group-hover:scale-105"
                        />
                        {editingStickerId === sticker.id ? (
                          <div className="flex items-center gap-1 w-full px-1">
                            <SettingsInput
                              value={editingStickerName}
                              onChange={(e) => setEditingStickerName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') void handleRenameSticker(sticker);
                                if (e.key === 'Escape') setEditingStickerId(null);
                              }}
                              className="h-6 px-1.5 text-[10px]"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => void handleRenameSticker(sticker)}
                              className="p-0.5 rounded border border-border text-primary cursor-pointer"
                              title={t('Simpan')}
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingStickerId(null)}
                              className="p-0.5 rounded border border-border text-muted-foreground cursor-pointer"
                              title={t('Batal')}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] font-medium text-foreground truncate max-w-full px-1">
                            {sticker.name}
                          </span>
                        )}
                        <div className="absolute top-1.5 right-1.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStickerId(sticker.id);
                              setEditingStickerName(sticker.name);
                            }}
                            className="p-1 rounded border border-border bg-background/90 text-muted-foreground hover:text-foreground cursor-pointer"
                            title={t('Ubah Nama Stiker')}
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSticker(sticker)}
                            className="p-1 rounded border border-border bg-background/90 text-muted-foreground hover:text-destructive cursor-pointer"
                            title={t('Hapus Stiker')}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className="flex flex-col items-center justify-center text-center cursor-pointer w-full h-full"
                      >
                        <div className="text-2xl opacity-30 mb-1">🏷️</div>
                        <span className="text-[9px] text-muted-foreground/60 font-semibold">
                          {t('Empty Slot')}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </SettingsCard>
        </div>

        {/* TIER 1 */}
        <div className="relative space-y-3">
          <div className="absolute -left-6 top-1 size-5 rounded-full border border-border bg-background text-muted-foreground flex items-center justify-center text-[10px]">
            💎
          </div>

          <SettingsCard padding="lg" className="space-y-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
              <span className="text-sm font-bold text-foreground">
                {t('Level 1')}
              </span>
              <div className="flex items-center gap-1.5">
                <span>{t('2 Boosts')}</span>
                <Lock className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
            </div>

            <div className="py-4 flex flex-col items-center justify-center text-center space-y-3">
              <div className="text-3xl opacity-40">🏷️</div>
              <div className="text-xs font-semibold text-muted-foreground">
                {t('+10 Sticker Slots')}
              </div>
              <SettingsButton
                variant="primary"
                onClick={() => onNavigateSection?.('boost')}
              >
                {t('Buy Level')}
              </SettingsButton>
            </div>
          </SettingsCard>
        </div>

        {/* TIER 2 */}
        <div className="relative space-y-3">
          <div className="absolute -left-6 top-1 size-5 rounded-full border border-border bg-background text-muted-foreground flex items-center justify-center text-[10px]">
            💎
          </div>

          <SettingsCard padding="lg" className="space-y-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
              <span className="text-sm font-bold text-foreground">
                {t('Level 2')}
              </span>
              <div className="flex items-center gap-1.5">
                <span>{t('7 Boosts')}</span>
                <Lock className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
            </div>

            <div className="py-4 flex flex-col items-center justify-center text-center space-y-3">
              <div className="text-3xl opacity-40">🏷️</div>
              <div className="text-xs font-semibold text-muted-foreground">
                {t('+15 Sticker Slots (30 total)')}
              </div>
              <SettingsButton
                variant="primary"
                onClick={() => onNavigateSection?.('boost')}
              >
                {t('Buy Level')}
              </SettingsButton>
            </div>
          </SettingsCard>
        </div>

        {/* TIER 3 */}
        <div className="relative space-y-3">
          <div className="absolute -left-6 top-1 size-5 rounded-full border border-border bg-background text-muted-foreground flex items-center justify-center text-[10px]">
            💎
          </div>

          <SettingsCard padding="lg" className="space-y-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
              <span className="text-sm font-bold text-foreground">
                {t('Level 3')}
              </span>
              <div className="flex items-center gap-1.5">
                <span>{t('14 Boosts')}</span>
                <Lock className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
            </div>

            <div className="py-4 flex flex-col items-center justify-center text-center space-y-3">
              <div className="text-3xl opacity-40">🏷️</div>
              <div className="text-xs font-semibold text-muted-foreground">
                {t('+30 Sticker Slots (60 total)')}
              </div>
              <SettingsButton
                variant="primary"
                onClick={() => onNavigateSection?.('boost')}
              >
                {t('Buy Level')}
              </SettingsButton>
            </div>
          </SettingsCard>
        </div>
      </div>
    </div>
  );
}
