import { useMemo, useState } from 'react';
import { Brain, Check, Pencil, Pin, PinOff, Plus, Search, Trash2, X } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import type { AtlasMemoryState } from '@/shared/hooks/atlas/use-atlas-memory';

export function AtlasMemoryPanel({ memory }: { memory: AtlasMemoryState }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return memory.memories;
    return memory.memories.filter((item) => item.content.toLowerCase().includes(q));
  }, [memory.memories, query]);

  const itemPercent =
    memory.usage.maxItems > 0
      ? Math.min(100, Math.round((memory.usage.count / memory.usage.maxItems) * 100))
      : 0;
  const tokenPercent =
    memory.usage.maxTokens > 0
      ? Math.min(100, Math.round((memory.usage.tokens / memory.usage.maxTokens) * 100))
      : 0;

  const handleCreate = async () => {
    const content = draft.trim();
    if (!content || !memory.canCreate || isSaving) return;
    setIsSaving(true);
    const ok = await memory.createMemory(content);
    if (ok) setDraft('');
    setIsSaving(false);
  };

  const handleSaveEdit = async (id: string) => {
    const content = editingContent.trim();
    if (!content || isSaving) return;
    setIsSaving(true);
    const ok = await memory.updateMemory(id, { content });
    if (ok) setEditingId(null);
    setIsSaving(false);
  };

  const handleDelete = async (id: string) => {
    setIsSaving(true);
    await memory.deleteMemory(id);
    setPendingDeleteId(null);
    setIsSaving(false);
  };

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">{t('Memori Atlas')}</h2>
        <p className="text-2xs text-muted-foreground">
          {t('Fakta yang Anda simpan di sini akan diingat Atlas pada percakapan berikutnya.')}
        </p>
      </div>

      <div className="rounded-xl border border-border/40 bg-card p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-2xs font-semibold text-foreground">
            <Brain className="size-3.5 text-primary" />
            {t('{{plan}}', { plan: memory.planName })}
          </span>
          <span className="text-2xs text-muted-foreground">
            {t('{{count}} / {{max}} memori', {
              count: memory.usage.count,
              max: memory.usage.maxItems,
            })}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${itemPercent}%` }} />
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary/60" style={{ width: `${tokenPercent}%` }} />
          </div>
          <p className="text-xss text-muted-foreground">
            {t('{{count}} token dari {{max}}', {
              count: memory.usage.tokens,
              max: memory.usage.maxTokens,
            })}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border/40 bg-card p-3.5 space-y-2.5">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={memory.maxContentChars}
          rows={2}
          placeholder={t('Tulis fakta yang ingin diingat Atlas, misalnya "Saya lebih suka jawaban singkat".')}
          className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xss text-muted-foreground">
            {t('{{count}} / {{max}} karakter', {
              count: draft.length,
              max: memory.maxContentChars,
            })}
          </span>
          <Button
            type="button"
            size="sm"
            disabled={!draft.trim() || !memory.canCreate || isSaving}
            onClick={handleCreate}
            className="h-7 px-3 text-2xs cursor-pointer"
          >
            <Plus className="size-3.5" />
            {t('Simpan memori')}
          </Button>
        </div>
        {!memory.canCreate && (
          <p className="text-xss text-warning-text">
            {t('Batas memori paket {{plan}} tercapai. Hapus beberapa memori atau upgrade paket.', {
              plan: memory.planName,
            })}
          </p>
        )}
        {memory.error && <p className="text-xss text-destructive">{t(memory.error)}</p>}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('Cari memori...')}
          className="h-8 pl-8 text-xs"
        />
      </div>

      <div className="space-y-2">
        {filtered.length === 0 && (
          <p className="rounded-xl border border-dashed border-border px-3.5 py-6 text-center text-2xs text-muted-foreground">
            {query
              ? t('Tidak ada hasil untuk "{{query}}"', { query })
              : t('Belum ada memori tersimpan.')}
          </p>
        )}

        {filtered.map((item) => (
          <div key={item.id} className="rounded-xl border border-border/40 bg-card p-3 space-y-2">
            {editingId === item.id ? (
              <>
                <textarea
                  value={editingContent}
                  onChange={(event) => setEditingContent(event.target.value)}
                  maxLength={memory.maxContentChars}
                  rows={2}
                  className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-2xs cursor-pointer"
                    onClick={() => setEditingId(null)}
                  >
                    <X className="size-3.5" />
                    {t('Batal')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-2 text-2xs cursor-pointer"
                    disabled={!editingContent.trim() || isSaving}
                    onClick={() => handleSaveEdit(item.id)}
                  >
                    <Check className="size-3.5" />
                    {t('Simpan')}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs text-foreground whitespace-pre-wrap break-words">{item.content}</p>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {item.pinned && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-xss text-primary">
                        <Pin className="size-2.5" />
                        {t('Disematkan')}
                      </span>
                    )}
                    {item.source === 'auto' && (
                      <span className="rounded-full border border-border bg-muted/40 px-1.5 py-0.5 text-xss text-muted-foreground">
                        {t('Dari Atlas')}
                      </span>
                    )}
                  </div>

                  {pendingDeleteId === item.id ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xss text-muted-foreground">{t('Hapus memori ini?')}</span>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        className="h-6 px-2 text-xss cursor-pointer"
                        disabled={isSaving}
                        onClick={() => handleDelete(item.id)}
                      >
                        {t('Ya, hapus')}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xss cursor-pointer"
                        onClick={() => setPendingDeleteId(null)}
                      >
                        {t('Batal')}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title={item.pinned ? t('Lepas sematan') : t('Sematkan')}
                        className="size-6 cursor-pointer"
                        onClick={() => memory.togglePin(item.id)}
                      >
                        {item.pinned ? <PinOff className="size-3" /> : <Pin className="size-3" />}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title={t('Edit')}
                        className="size-6 cursor-pointer"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditingContent(item.content);
                        }}
                      >
                        <Pencil className="size-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        title={t('Hapus')}
                        className="size-6 cursor-pointer text-destructive"
                        onClick={() => setPendingDeleteId(item.id)}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
