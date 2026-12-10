import React, { useState, useRef, useEffect } from 'react';
import { Trash2, Pencil, Check, X } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsInput,
  SettingsListCard,
  SettingsListRow,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Colony, CommunityCustomEmoji } from '@/chat/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';

interface EmojisTabProps {
  activeColony: Colony;
  serverEmojis: CommunityCustomEmoji[];
  setServerEmojis: React.Dispatch<React.SetStateAction<CommunityCustomEmoji[]>>;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function EmojisTab({
  activeColony,
  serverEmojis,
  setServerEmojis,
  onUpdateColony,
  t,
}: EmojisTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [_isLoading, _setIsLoading] = useState(false);
  const [editingEmojiId, setEditingEmojiId] = useState<string | null>(null);
  const [editingEmojiName, setEditingEmojiName] = useState('');

  const boostTier = activeColony.boostTier || 0;
  const maxEmojiSlots = boostTier >= 3 ? 250 : boostTier === 2 ? 150 : boostTier === 1 ? 100 : 50;

  useEffect(() => {
    let isMounted = true;
    const fetchEmojis = async () => {
      try {
        const dbEmojis = await colonyApi.getServerEmojis(activeColony.id);
        if (isMounted && Array.isArray(dbEmojis) && dbEmojis.length > 0) {
          const mapped: CommunityCustomEmoji[] = dbEmojis.map((e) => ({
            id: e.id,
            name: e.name,
            url: e.url,
            char: '',
          }));
          setServerEmojis(mapped);
        }
      } catch (err) {
        console.error('Failed to load colony emojis:', err);
      }
    };
    fetchEmojis();
    return () => {
      isMounted = false;
    };
  }, [activeColony.id, setServerEmojis]);

  const handleFileUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const remainingSlots = maxEmojiSlots - serverEmojis.length;
    if (remainingSlots <= 0) {
      toast.error(t('Batas maksimal {{limit}} emoji telah tercapai.', { limit: maxEmojiSlots }));
      return;
    }

    const filesToProcess = Array.from(files).slice(0, remainingSlots);

    filesToProcess.forEach((file) => {
      if (file.size > 2 * 1024 * 1024) {
        toast.error(
          t('File {{file}} melebihi batas 256 KB / 2 MB. Dilewati.', { file: file.name }),
        );
        return;
      }

      const reader = new FileReader();
      reader.onload = async (e) => {
        const url = e.target?.result as string;
        if (url) {
          const rawName = file.name.split('.')[0] || 'custom_emoji';
          const cleanName = rawName
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, '')
            .slice(0, 32);

          try {
            const created = await colonyApi.addServerEmoji(activeColony.id, {
              name: cleanName || 'emoji',
              code: `:${cleanName || 'emoji'}:`,
              url,
            });

            const emItem: CommunityCustomEmoji = {
              id: created?.id || `emoji_${Date.now()}`,
              name: cleanName || 'emoji',
              url,
              char: '',
            };

            setServerEmojis((prev) => {
              const next = [...prev, emItem];
              onUpdateColony(activeColony.id, { emojis: next }).catch(() => {});
              return next;
            });
            toast.success(t('Emoji :{{name}}: berhasil diunggah! ✨', { name: cleanName }));
          } catch {
            toast.error(t('Gagal mengunggah emoji ke colony.'));
          }
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddPreset = async (name: string, char: string) => {
    if (serverEmojis.length >= maxEmojiSlots) {
      toast.error(t('Batas maksimal {{limit}} emoji telah tercapai.', { limit: maxEmojiSlots }));
      return;
    }
    try {
      const created = await colonyApi.addServerEmoji(activeColony.id, {
        name,
        code: `:${name}:`,
        url: '',
      });
      const newEm: CommunityCustomEmoji = {
        id: created?.id || `emoji_${Date.now()}`,
        name,
        char,
      };
      setServerEmojis((prev) => {
        const next = [...prev, newEm];
        onUpdateColony(activeColony.id, { emojis: next }).catch(() => {});
        return next;
      });
      toast.success(t('Emoji :{{name}}: berhasil ditambahkan!', { name }));
    } catch {
      toast.error(t('Gagal menambahkan preset emoji.'));
    }
  };

  const handleRenameEmoji = async (em: CommunityCustomEmoji) => {
    const clean = editingEmojiName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32);
    if (!clean) {
      toast.error(t('Nama emoji tidak valid'));
      return;
    }
    try {
      await colonyApi.updateServerEmoji(activeColony.id, em.id, { name: clean });
      const next = serverEmojis.map((e) => (e.id === em.id ? { ...e, name: clean } : e));
      setServerEmojis(next);
      await onUpdateColony(activeColony.id, { emojis: next });
      setEditingEmojiId(null);
      toast.success(t('Emoji diubah menjadi :{{value}}:', { value: clean }));
    } catch {
      toast.error(t('Gagal mengubah nama emoji.'));
    }
  };

  const handleDeleteEmoji = async (em: CommunityCustomEmoji) => {
    try {
      await colonyApi.deleteServerEmoji(activeColony.id, em.id);
      const next = serverEmojis.filter((e) => e.id !== em.id);
      setServerEmojis(next);
      await onUpdateColony(activeColony.id, { emojis: next });
      toast.success(t('Emoji :{{name}}: berhasil dihapus.', { name: em.name }));
    } catch {
      toast.error(t('Gagal menghapus emoji.'));
    }
  };

  return (
    <div
      className="w-full space-y-6"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFileUpload(e.dataTransfer.files);
      }}
    >
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        multiple
        accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={(e) => {
          handleFileUpload(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      <SettingsPageHeader
        title={t('Emoji')}
        description={t('Add up to {{limit}} custom emoji that anyone can use in this colony. Animated GIF emoji may be used by members with Anticeil Nectar.', { limit: maxEmojiSlots })}
        actions={
          <SettingsButton
            variant="primary"
            size="default"
            onClick={() => fileInputRef.current?.click()}
          >
            {t('Upload Emoji')}
          </SettingsButton>
        }
      />

      <p className="text-[11px] text-muted-foreground leading-relaxed">
        {t(
          'If you want to upload multiple emojis or skip the editor, drag and drop the file(s) onto this page. The emojis will be named using the file name.',
        )}
      </p>

      <div className="border-b border-border/60" />

      {/* Empty State or Emojis Table */}
      {serverEmojis.length === 0 ? (
        <div
          className={cn(
            'py-16 px-4 rounded-2xl border border-dashed bg-transparent flex flex-col items-center justify-center text-center transition-colors',
            isDragging
              ? 'border-primary'
              : 'border-border',
          )}
        >
          <div className="size-14 rounded-2xl border border-border bg-transparent flex items-center justify-center text-2xl mb-3">
            ✨
          </div>
          <h3 className="text-sm font-bold text-foreground">{t('No Emoji')}</h3>
          <p className="text-xs text-muted-foreground mt-1">
            {t('Get the party started by uploading an emoji')}
          </p>

          <div className="mt-5 flex flex-wrap gap-2 justify-center">
            <span className="text-[10px] text-muted-foreground self-center mr-1">
              {t('Atau pilih cepat:')}
            </span>
            {[
              { name: 'fire', char: '🔥' },
              { name: 'rocket', char: '🚀' },
              { name: 'robot', char: '🤖' },
              { name: 'party', char: '🎉' },
              { name: 'pepe_pog', char: '🐸' },
              { name: 'skull', char: '💀' },
            ].map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => handleAddPreset(p.name, p.char)}
                className="px-2.5 py-1 rounded-lg border border-border bg-transparent hover:border-primary/60 text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>{p.char}</span>
                <span className="text-[10px] text-muted-foreground font-mono">
                  :{p.name}:
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
            <span>
              {t('EMOJI')} ({serverEmojis.length}/{maxEmojiSlots})
            </span>
            <span className="text-[11px] text-muted-foreground">
              {Math.max(0, maxEmojiSlots - serverEmojis.length)} {t('slots remaining')}
            </span>
          </div>

          <SettingsListCard>
            {serverEmojis.map((em) => (
              <SettingsListRow
                key={em.id}
                interactive
                className="p-3 group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="size-9 rounded-lg border border-border bg-transparent flex items-center justify-center shrink-0 overflow-hidden">
                    {em.url ? (
                      <img
                        src={em.url}
                        alt={em.name}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="text-xl">{em.char || '✨'}</span>
                    )}
                  </div>

                  <div className="min-w-0">
                    {editingEmojiId === em.id ? (
                      <div className="flex items-center gap-1.5">
                        <SettingsInput
                          value={editingEmojiName}
                          onChange={(e) => setEditingEmojiName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleRenameEmoji(em);
                            if (e.key === 'Escape') setEditingEmojiId(null);
                          }}
                          className="h-7 w-36 font-mono text-xs"
                          autoFocus
                        />
                        <SettingsButton
                          variant="outline"
                          size="icon-sm"
                          onClick={() => void handleRenameEmoji(em)}
                          title={t('Simpan')}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </SettingsButton>
                        <SettingsButton
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setEditingEmojiId(null)}
                          title={t('Batal')}
                        >
                          <X className="w-3.5 h-3.5" />
                        </SettingsButton>
                      </div>
                    ) : (
                      <>
                        <span className="text-xs font-mono font-bold text-foreground">
                          :{em.name}:
                        </span>
                        <div className="text-[10px] text-muted-foreground">
                          {t('Uploaded by')} {activeColony.name || t('Member')}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <SettingsButton
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => {
                      setEditingEmojiId(em.id);
                      setEditingEmojiName(em.name);
                    }}
                    title={t('Ubah Nama Emoji')}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </SettingsButton>
                  <SettingsButton
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => handleDeleteEmoji(em)}
                    className="hover:text-destructive hover:border-destructive/40"
                    title={t('Hapus Emoji')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </SettingsButton>
                </div>
              </SettingsListRow>
            ))}
          </SettingsListCard>
        </div>
      )}
    </div>
  );
}
