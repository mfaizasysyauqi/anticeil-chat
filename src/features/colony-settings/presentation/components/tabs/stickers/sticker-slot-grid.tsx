import type { Dispatch, SetStateAction } from 'react';
import { Check, Pencil, Trash2, X } from 'lucide-react';
import { SettingsInput } from '@/shared/ui/settings-ui';
import type { ColonySticker } from '@/features/chat/domain/entities/chat-types';

interface StickerSlotGridProps {
  stickers: ColonySticker[];
  editingStickerId: string | null;
  editingStickerName: string;
  setEditingStickerName: Dispatch<SetStateAction<string>>;
  setEditingStickerId: Dispatch<SetStateAction<string | null>>;
  onRenameSticker: (sticker: ColonySticker) => Promise<void>;
  onDeleteSticker: (sticker: ColonySticker) => Promise<void>;
  onUploadClick: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function StickerSlotGrid({
  stickers,
  editingStickerId,
  editingStickerName,
  setEditingStickerName,
  setEditingStickerId,
  onRenameSticker,
  onDeleteSticker,
  onUploadClick,
  t,
}: StickerSlotGridProps) {
  return (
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
                        if (e.key === 'Enter') void onRenameSticker(sticker);
                        if (e.key === 'Escape') setEditingStickerId(null);
                      }}
                      className="h-6 px-1.5 text-xss"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => void onRenameSticker(sticker)}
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
                  <span className="text-xss font-medium text-foreground truncate max-w-full px-1">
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
                    onClick={() => onDeleteSticker(sticker)}
                    className="p-1 rounded border border-border bg-background/90 text-muted-foreground hover:text-destructive cursor-pointer"
                    title={t('Hapus Stiker')}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </>
            ) : (
              <div
                onClick={onUploadClick}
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
  );
}
