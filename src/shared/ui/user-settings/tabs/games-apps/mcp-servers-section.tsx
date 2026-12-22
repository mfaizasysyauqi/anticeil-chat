import { useState, type Dispatch, type SetStateAction } from 'react';
import { Link2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { ConnectMcpServerDialog } from '@/shared/ui/user-settings/tabs/games-apps/connect-mcp-server-dialog';
import {
  mcpServersApi,
  type McpServerDto,
  type McpServerStatus,
} from '@/shared/api/user-settings/mcp-servers-api';
import { openMcpOAuthPopup } from '@/shared/api/user-settings/mcp-oauth-popup';

interface McpServersSectionProps {
  servers: McpServerDto[];
  setServers: Dispatch<SetStateAction<McpServerDto[]>>;
}

export function McpServersSection({ servers, setServers }: McpServersSectionProps) {
  const { t } = useTranslation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refreshServers = async () => {
    setServers(await mcpServersApi.list());
  };

  const handleTest = async (id: string) => {
    setBusyId(id);
    try {
      const updated = await mcpServersApi.test(id);
      setServers((prev) => prev.map((server) => (server.id === id ? updated : server)));
      toast.success(t('Server MCP terhubung: {{count}} tool ditemukan.', { count: updated.tools.length }));
    } catch (err) {
      const message = err instanceof Error ? err.message : undefined;
      toast.error(message || t('Gagal menghubungi server MCP.'));
      await refreshServers();
    } finally {
      setBusyId(null);
    }
  };

  const handleReconnect = async (id: string) => {
    setBusyId(id);
    try {
      const authorizeUrl = await mcpServersApi.oauthStart(id);
      await openMcpOAuthPopup(authorizeUrl);
      await refreshServers();
      toast.success(t('Server MCP terhubung ulang.'));
    } catch (err) {
      const message = err instanceof Error ? err.message : undefined;
      toast.error(message || t('Gagal menghubungkan ulang server MCP.'));
    } finally {
      setBusyId(null);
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
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="text-xs font-bold text-foreground truncate">{server.name}</div>
                  {server.authType === 'oauth' && (
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-1.5 py-0.5 text-2xs font-semibold',
                        statusClass(server.status),
                      )}
                    >
                      {statusLabel(server.status, t)}
                    </span>
                  )}
                </div>
                <div className="text-2xs text-muted-foreground truncate">
                  {server.url} • {t('{{count}} tool', { count: server.tools?.length || 0 })}
                </div>
                {server.lastError && (
                  <div className="text-2xs text-destructive truncate">{server.lastError}</div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {server.authType === 'oauth' && server.status !== 'connected' && (
                  <button
                    type="button"
                    onClick={() => void handleReconnect(server.id)}
                    disabled={busyId === server.id}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer disabled:opacity-50"
                    title={t('Hubungkan ulang')}
                  >
                    <Link2 className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleTest(server.id)}
                  disabled={busyId === server.id}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer disabled:opacity-50"
                  title={t('Tes koneksi')}
                >
                  <RefreshCw className={cn('size-3.5', busyId === server.id && 'animate-spin')} />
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
        onOAuthCompleted={refreshServers}
      />
    </>
  );
}

function statusLabel(status: McpServerStatus | undefined, t: (key: string) => string) {
  if (status === 'needs_reauth') return t('Perlu otorisasi ulang');
  if (status === 'pending') return t('Menunggu otorisasi');
  return t('Terhubung');
}

function statusClass(status: McpServerStatus | undefined) {
  if (status === 'needs_reauth') return 'bg-destructive/10 text-destructive';
  if (status === 'pending') return 'bg-muted text-muted-foreground';
  return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
}
