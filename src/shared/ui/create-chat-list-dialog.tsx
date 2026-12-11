import React, { useState, useEffect, useMemo } from 'react';
import { Check, ListPlus, Search, Users, Compass } from 'lucide-react';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';

export interface SelectableListItem {
  id: string;
  name: string;
  subtitle?: string;
  avatar?: string | null;
  kind: 'friend' | 'colony';
}

export interface CreateChatListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: SelectableListItem[];
  initialSelectedIds?: string[];
  onSave: (name: string, selectedIds: string[]) => Promise<void> | void;
}

export function CreateChatListDialog({
  open,
  onOpenChange,
  items,
  initialSelectedIds = [],
  onSave,
}: CreateChatListDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSelectedIds);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setSearch('');
      setSelectedIds(initialSelectedIds);
    }
  }, [open, initialSelectedIds]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.subtitle && item.subtitle.toLowerCase().includes(q)),
    );
  }, [items, search]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSaving) return;
    setIsSaving(true);
    try {
      await onSave(name.trim(), selectedIds);
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <MediumDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<ListPlus className="w-4 h-4 text-primary" />}
      title={t('Buat List Baru')}
      description={t('Kelompokkan teman atau colony ke dalam tab filter khusus.')}
      className="sm:max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Nama List')}
          </label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('Contoh: Kerja, Keluarga, Gaming...')}
            autoFocus
            className="h-9 text-sm bg-muted/40 border-border"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('Pilih Teman / Colony')} ({selectedIds.length})
            </label>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Cari teman atau colony...')}
              className="h-8 pl-8 text-xs bg-muted/30 border-border"
            />
          </div>

          <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-1 pr-1 border border-border/60 rounded-lg p-1.5 bg-muted/15">
            {filteredItems.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                {t('Tidak ada item yang cocok.')}
              </div>
            ) : (
              filteredItems.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleId(item.id)}
                    className={cn(
                      'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer',
                      isSelected ? 'bg-primary/15 text-foreground' : 'hover:bg-muted/60 text-foreground/90',
                    )}
                  >
                    <CommunityAvatar
                      name={item.name}
                      imageUrl={item.avatar || undefined}
                      size={30}
                      variant={item.kind === 'colony' ? 'squircle' : 'circle'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{item.name}</div>
                      <div className="text-xss text-muted-foreground flex items-center gap-1 truncate">
                        {item.kind === 'colony' ? (
                          <Compass className="w-2.5 h-2.5 shrink-0" />
                        ) : (
                          <Users className="w-2.5 h-2.5 shrink-0" />
                        )}
                        <span>{item.subtitle || (item.kind === 'colony' ? t('Colony') : t('Teman'))}</span>
                      </div>
                    </div>
                    <div
                      className={cn(
                        'size-4 rounded border flex items-center justify-center shrink-0 transition-colors',
                        isSelected
                          ? 'bg-primary border-primary text-primary-foreground'
                          : 'border-muted-foreground/40 bg-transparent',
                      )}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={!name.trim() || isSaving}
            className="text-xs font-semibold cursor-pointer px-4"
          >
            {isSaving ? t('Menyimpan...') : t('Simpan')}
          </Button>
        </div>
      </form>
    </MediumDialog>
  );
}
