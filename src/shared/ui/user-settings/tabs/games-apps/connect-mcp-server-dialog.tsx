import { useState } from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import {
  mcpServersApi,
  type McpAuthType,
  type McpServerDto,
} from '@/shared/api/user-settings/mcp-servers-api';
import { openMcpOAuthPopup } from '@/shared/api/user-settings/mcp-oauth-popup';

interface ConnectMcpServerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (server: McpServerDto) => void;
  onOAuthCompleted?: () => void | Promise<void>;
}

interface HeaderRow {
  key: string;
  value: string;
}

const AUTH_MODES: McpAuthType[] = ['headers', 'oauth'];

export function ConnectMcpServerDialog({
  open,
  onOpenChange,
  onSaved,
  onOAuthCompleted,
}: ConnectMcpServerDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [authType, setAuthType] = useState<McpAuthType>('headers');
  const [headers, setHeaders] = useState<HeaderRow[]>([{ key: '', value: '' }]);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const reset = () => {
    setName('');
    setUrl('');
    setAuthType('headers');
    setHeaders([{ key: '', value: '' }]);
    setClientId('');
    setClientSecret('');
  };

  const updateHeader = (index: number, patch: Partial<HeaderRow>) => {
    setHeaders((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const removeHeader = (index: number) => {
    setHeaders((prev) => (prev.length === 1 ? [{ key: '', value: '' }] : prev.filter((_, i) => i !== index)));
  };

  const handleSubmit = async () => {
    const cleanName = name.trim();
    const cleanUrl = url.trim();

    if (!cleanName) {
      toast.error(t('Nama server MCP wajib diisi.'));
      return;
    }

    if (!cleanUrl) {
      toast.error(t('URL server MCP wajib diisi.'));
      return;
    }

    setIsSaving(true);

    try {
      if (authType === 'oauth') {
        const { server, authorizeUrl } = await mcpServersApi.create({
          name: cleanName,
          url: cleanUrl,
          authType: 'oauth',
          clientId: clientId.trim() || undefined,
          clientSecret: clientSecret.trim() || undefined,
        });

        onSaved(server);
        reset();
        onOpenChange(false);

        if (authorizeUrl) {
          await openMcpOAuthPopup(authorizeUrl);
          await onOAuthCompleted?.();
          toast.success(t('OAuth MCP berhasil. Server terhubung.'));
        } else {
          toast.success(t('Server MCP {{name}} ditambahkan.', { name: server.name }));
        }

        return;
      }

      const { server } = await mcpServersApi.create({
        name: cleanName,
        url: cleanUrl,
        headers: headers
          .map((row) => ({ key: row.key.trim(), value: row.value }))
          .filter((row) => row.key !== ''),
      });

      onSaved(server);
      toast.success(t('Server MCP {{name}} ditambahkan.', { name: server.name }));
      reset();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : undefined;
      toast.error(message || t('Gagal menambahkan server MCP.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>{t('Tambahkan Kustom MCP')}</DialogTitle>
          <DialogDescription>
            {t('Menambahkan server MCP jarak jauh agar Atlas dapat menggunakan alatnya dalam percakapan Anda.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-foreground">{t('Nama')}</span>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="my-mcp-server"
              autoComplete="off"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-foreground">{t('URL Server')}</span>
            <Input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://mcp.example.com/mcp"
              autoComplete="off"
              spellCheck={false}
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-foreground">{t('Mode Autentikasi')}</span>
            <div className="flex rounded-lg border border-border/70 p-0.5">
              {AUTH_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setAuthType(mode)}
                  className={cn(
                    'flex-1 h-7 rounded-md text-2xs font-semibold transition-colors cursor-pointer',
                    authType === mode
                      ? 'bg-muted text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {mode === 'headers' ? t('Header') : 'OAuth'}
                </button>
              ))}
            </div>
          </div>

          {authType === 'headers' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">{t('Header')}</span>
                <button
                  type="button"
                  onClick={() => setHeaders((prev) => [...prev, { key: '', value: '' }])}
                  className="text-2xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  + {t('Tambah header')}
                </button>
              </div>

              {headers.map((row, index) => (
                <div key={index} className="flex items-center gap-1.5">
                  <Input
                    value={row.key}
                    onChange={(event) => updateHeader(index, { key: event.target.value })}
                    placeholder={t('Kunci')}
                    className="flex-1"
                    autoComplete="off"
                  />
                  <Input
                    value={row.value}
                    onChange={(event) => updateHeader(index, { value: event.target.value })}
                    placeholder={t('Nilai')}
                    className="flex-1"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    onClick={() => removeHeader(index)}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-muted/40 transition-colors cursor-pointer"
                    title={t('Hapus header')}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-foreground">{t('Client ID (opsional)')}</span>
                <Input
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                  placeholder="client_abc123"
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-foreground">
                  {t('Client Secret (opsional)')}
                </span>
                <Input
                  type="password"
                  value={clientSecret}
                  onChange={(event) => setClientSecret(event.target.value)}
                  placeholder="••••••••"
                  autoComplete="off"
                />
              </label>

              <p className="text-2xs text-muted-foreground">
                {t('Kosongkan untuk registrasi otomatis (DCR). Jendela otorisasi akan terbuka setelah disimpan.')}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            {t('Batal')}
          </Button>
          <Button onClick={handleSubmit} loading={isSaving}>
            {authType === 'oauth' ? <Link2 className="size-3.5" /> : <Plus className="size-3.5" />}
            {isSaving
              ? t('Menghubungkan...')
              : authType === 'oauth'
                ? t('Hubungkan dengan OAuth')
                : t('Tambah MCP')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
