import { useState, type Dispatch, type SetStateAction } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { ConnectMcpServerDialog } from '@/shared/ui/user-settings/tabs/games-apps/connect-mcp-server-dialog';
import { mcpServersApi, type McpServerDto } from '@/shared/api/user-settings/mcp-servers-api';

interface McpServersSectionProps {
  servers: McpServerDto[];
  setServers: Dispatch<SetStateAction<McpServerDto[]>>;
}

export function McpServersSection({ servers, setServers }: McpServersSectionProps) {
  const { t } = useTranslation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);

  const handleTest = async (id: string) => {
    setTestingId(id);
    try {
      const updated = await mcpServersApi.test(id);
      setServers((prev) => prev.map((server) => (server.id === id ? updated : server)));
      toast.success(t('Server MCP terhubung: {{count}} tool ditemukan.', { count: updated.tools.length }));
    } catch (err) {
      const message = err instanceof Error ? err.message : undefined;
      toast.error(message || t('Gagal menghubungi server MCP.'));
    } finally {
      setTestingId(null);
    }
  };

  const handleRemove = async (id: string) => {
    await mcpServersApi.remove(id);
    setServers((prev) => prev.filter((server) => server.id !== id));
    toast.success(t('Server MCP dihapus.'));
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsDialogOpen(true)}
        className="w-full h-10 px-3.5 rounded-xl border border-dashed border-border/70 flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-all cursor-pointer"
      >
        <Plus className="size-4" />
        {t('Tambahkan Kustom MCP')}
      </button>

      {servers.length > 0 && (
        <div className="space-y-2">
          {servers.map((server) => (
            <div
              key={server.id}
              className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate">{server.name}</div>
                <div className="text-2xs text-muted-foreground truncate">
                  {server.url} • {t('{{count}} tool', { count: server.tools?.length || 0 })}
                </div>
                {server.lastError && (
                  <div className="text-2xs text-destructive truncate">{server.lastError}</div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleTest(server.id)}
                  disabled={testingId === server.id}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer disabled:opacity-50"
                  title={t('Tes koneksi')}
                >
                  <RefreshCw
                    className={cn('size-3.5', testingId === server.id && 'animate-spin')}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => void handleRemove(server.id)}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-muted/40 transition-colors cursor-pointer"
                  title={t('Hapus server')}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConnectMcpServerDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onSaved={(server) => setServers((prev) => [server, ...prev])}
      />
    </>
  );
}
