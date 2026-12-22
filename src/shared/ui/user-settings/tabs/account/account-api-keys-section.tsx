import { useEffect, useState } from 'react';
import { Copy, Key, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { useTranslation } from '@/core/i18n/index';
import {
  apiKeysApi,
  API_KEY_SCOPES,
  READ_ONLY_SCOPES,
  type ApiKeyDto,
  type CreatedApiKeyDto,
} from '@/shared/api/user-settings/api-keys-api';

const EXPIRY_OPTIONS = [
  { value: '', label: 'Tanpa kedaluwarsa' },
  { value: '30', label: '30 hari' },
  { value: '90', label: '90 hari' },
  { value: '365', label: '1 tahun' },
];

export function AccountApiKeysSection() {
  const { t } = useTranslation();
  const [keys, setKeys] = useState<ApiKeyDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [name, setName] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('');
  const [scopes, setScopes] = useState<string[]>(READ_ONLY_SCOPES);
  const [fullAccess, setFullAccess] = useState(false);
  const [createdKey, setCreatedKey] = useState<CreatedApiKeyDto | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    apiKeysApi
      .list()
      .then((data) => {
        if (!cancelled) setKeys(data);
      })
      .catch(() => {
        if (!cancelled) toast.error(t('Gagal memuat API key.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreate = async () => {
    const cleanName = name.trim();

    if (!cleanName) {
      toast.error(t('Nama API key wajib diisi.'));
      return;
    }

    if (!fullAccess && scopes.length === 0) {
      toast.error(t('Pilih minimal satu akses.'));
      return;
    }

    setIsSaving(true);

    try {
      const created = await apiKeysApi.create({
        name: cleanName,
        expiresInDays: expiresInDays ? Number(expiresInDays) : undefined,
        scopes: fullAccess ? ['*'] : scopes,
      });

      setKeys((prev) => [created, ...prev]);
      setCreatedKey(created);
      setName('');
      setExpiresInDays('');
      setScopes(READ_ONLY_SCOPES);
      setFullAccess(false);
      setIsCreating(false);
      toast.success(t('API key dibuat.'));
    } catch (err) {
      const message = err instanceof Error ? err.message : undefined;
      toast.error(message || t('Gagal membuat API key.'));
    } finally {
      setIsSaving(false);
    }
  };

  const toggleScope = (scope: string) => {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((item) => item !== scope) : [...prev, scope],
    );
  };

  const handleRevoke = async (id: string) => {
    try {
      await apiKeysApi.revoke(id);
      setKeys((prev) => prev.filter((key) => key.id !== id));
      if (createdKey?.id === id) setCreatedKey(null);
      toast.success(t('API key dihapus.'));
    } catch {
      toast.error(t('Gagal menghapus API key.'));
    }
  };

  const handleCopy = async () => {
    if (!createdKey) return;

    try {
      await navigator.clipboard.writeText(createdKey.key);
      toast.success(t('API key disalin.'));
    } catch {
      toast.error(t('Gagal menyalin API key.'));
    }
  };

  return (
    <div id="account-api-keys" className="space-y-3 scroll-mt-4">
      <h3 className="text-sm font-bold text-foreground">{t('API Keys')}</h3>

      {createdKey && (
        <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 space-y-2">
          <div className="text-2xs font-semibold text-muted-foreground label-caps">
            {t('Salin sekarang - key tidak akan ditampilkan lagi')}
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 min-w-0 truncate rounded-md border border-border bg-input px-2 py-1.5 text-xs font-mono text-foreground">
              {createdKey.key}
            </code>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void handleCopy()}
              className="h-8 text-xs font-semibold cursor-pointer"
            >
              <Copy className="size-3.5" />
              {t('Salin')}
            </Button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="p-4 flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" />
            {t('Memuat...')}
          </div>
        ) : keys.length === 0 ? (
          <div className="p-4 text-xs text-muted-foreground">
            {t('Belum ada API key. Buat satu untuk memakai Anticeil dari Codex, MCP, atau SDK.')}
          </div>
        ) : (
          keys.map((key) => (
            <div key={key.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-foreground truncate">{key.name}</div>
                <div className="text-2xs text-muted-foreground font-mono">{key.keyPrefix}...</div>
                <div className="text-2xs text-muted-foreground mt-0.5">
                  {key.lastUsedAt
                    ? t('Terakhir dipakai {{date}}', {
                        date: new Date(key.lastUsedAt).toLocaleDateString(),
                      })
                    : t('Belum pernah dipakai')}
                  {key.expiresAt && key.expiresAt !== null
                    ? ` • ${t('Kedaluwarsa {{date}}', {
                        date: new Date(key.expiresAt).toLocaleDateString(),
                      })}`
                    : ` • ${t('Tanpa kedaluwarsa')}`}
                </div>
                <div className="flex flex-wrap gap-1 mt-1">
                  {(key.scopes?.length ? key.scopes : ['*']).map((scope) => (
                    <span
                      key={scope}
                      className="rounded bg-muted px-1.5 py-0.5 text-2xs font-mono text-muted-foreground"
                    >
                      {scope === '*' ? t('Semua akses') : scope}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleRevoke(key.id)}
                className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-muted/40 transition-colors cursor-pointer shrink-0"
                title={t('Hapus API key')}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))
        )}

        {isCreating ? (
          <div className="p-4 bg-muted/20 space-y-3">
            <div className="space-y-1">
              <label className="text-2xs font-semibold text-muted-foreground label-caps">
                {t('Nama')}
              </label>
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('Misalnya: Codex laptop')}
                className="text-xs h-9 bg-input border-border text-foreground"
                autoComplete="off"
              />
            </div>
            <div className="space-y-1">
              <label className="text-2xs font-semibold text-muted-foreground label-caps">
                {t('Masa berlaku')}
              </label>
              <select
                value={expiresInDays}
                onChange={(event) => setExpiresInDays(event.target.value)}
                className="w-full h-9 rounded-md border border-border bg-input px-2 text-xs text-foreground"
              >
                {EXPIRY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(option.label)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <span className="text-2xs font-semibold text-muted-foreground label-caps">
                {t('Akses')}
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFullAccess(false);
                    setScopes(READ_ONLY_SCOPES);
                  }}
                  className="rounded-md border border-border px-2 py-1 text-2xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {t('Read-only')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFullAccess(false);
                    setScopes(['chat:read', 'chat:write', 'colonies:read']);
                  }}
                  className="rounded-md border border-border px-2 py-1 text-2xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {t('Chat + tulis')}
                </button>
                <button
                  type="button"
                  onClick={() => setFullAccess(true)}
                  className="rounded-md border border-border px-2 py-1 text-2xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {t('Semua akses')}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {API_KEY_SCOPES.map((scope) => (
                  <label
                    key={scope.value}
                    className="flex items-center gap-1.5 text-2xs text-foreground"
                  >
                    <input
                      type="checkbox"
                      className="accent-primary"
                      disabled={fullAccess}
                      checked={fullAccess || scopes.includes(scope.value)}
                      onChange={() => toggleScope(scope.value)}
                    />
                    {t(scope.label)}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isSaving}
                onClick={() => setIsCreating(false)}
                className="h-8 text-xs font-semibold cursor-pointer"
              >
                {t('Batal')}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSaving}
                onClick={() => void handleCreate()}
                className="h-8 text-xs font-bold cursor-pointer"
              >
                {isSaving ? <Loader2 className="size-3.5 animate-spin" /> : <Key className="size-3.5" />}
                {isSaving ? t('Membuat...') : t('Buat API key')}
              </Button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="w-full p-4 flex items-center gap-3 text-left hover:bg-muted/30 transition-colors cursor-pointer"
          >
            <Plus className="size-4 text-primary" />
            <div>
              <div className="text-xs font-semibold text-foreground">{t('Buat API key')}</div>
              <div className="text-2xs text-muted-foreground">
                {t('Untuk Codex, MCP server, atau integrasi SDK.')}
              </div>
            </div>
          </button>
        )}
      </div>
    </div>
  );
}
