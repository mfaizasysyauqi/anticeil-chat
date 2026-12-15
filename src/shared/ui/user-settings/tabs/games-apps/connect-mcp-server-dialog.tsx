import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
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
import { mcpServersApi, type McpServerDto } from '@/shared/api/user-settings/mcp-servers-api';

interface ConnectMcpServerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (server: McpServerDto) => void;
}

interface HeaderRow {
  key: string;
  value: string;
}

export function ConnectMcpServerDialog({
  open,
  onOpenChange,
  onSaved,
}: ConnectMcpServerDialogProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [headers, setHeaders] = useState<HeaderRow[]>([{ key: '', value: '' }]);
  const [isSaving, setIsSaving] = useState(false);

  const reset = () => {
    setName('');
    setUrl('');
    setHeaders([{ key: '', value: '' }]);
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
      const server = await mcpServersApi.create({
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
          <DialogTitle>{t('Tambahkan Server MCP')}</DialogTitle>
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
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            {t('Batal')}
          </Button>
          <Button onClick={handleSubmit} loading={isSaving}>
            <Plus className="size-3.5" />
            {isSaving ? t('Menghubungkan...') : t('Tambah MCP')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
