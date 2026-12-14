import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderPlus,
  GitBranch,
  Mail,
  Megaphone,
  Play,
  Send,
  Undo2,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type {
  AiToolCall,
  LaunchAppArgs,
  OrganizeFoldersArgs,
  SendColonyChannelMessageArgs,
  SendDirectMessageArgs,
} from '@/shared/contracts/atlas-agent/index';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isOrganizeFoldersArgs(value: unknown): value is OrganizeFoldersArgs {
  return (
    isRecord(value) &&
    Array.isArray(value.folders) &&
    value.folders.every(
      (folder) =>
        isRecord(folder) &&
        typeof folder.name === 'string' &&
        Array.isArray(folder.items),
    )
  );
}

export function ToolExecutionCard({
  toolCall,
  onExecute,
  onCancel,
  onApplyFolderPlan,
  onUndoFolderPlan,
}: {
  toolCall: AiToolCall;
  onExecute: () => void;
  onCancel: () => void;
  onApplyFolderPlan?: () => void | Promise<void>;
  onUndoFolderPlan?: () => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const [isBusy, setIsBusy] = useState(false);
  const isExecuted = toolCall.status === 'executed';
  const isCancelled = toolCall.status === 'cancelled';

  const runAction = async (action?: () => void | Promise<void>) => {
    if (!action || isBusy) return;
    setIsBusy(true);
    try {
      await action();
    } finally {
      setIsBusy(false);
    }
  };

  if (toolCall.function.name === 'launch_application') {
    const args = toolCall.parsedArgs as LaunchAppArgs;
    return (
      <div className="p-3 rounded-xl bg-card border border-primary/30 flex flex-col gap-2.5 shadow-sm text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="size-7 rounded-lg bg-primary/20 text-primary flex items-center justify-center shrink-0">
              <Play className="size-3.5 fill-current" />
            </div>
            <div>
              <span className="text-xs font-bold text-foreground">
                {args.appId === 'apps-view' || args.appId === 'apps'
                  ? t('Buka: Aplikasi')
                  : t('Luncurkan Aplikasi: {{appName}}', { appName: args.appName || args.appId })}
              </span>
              <span className="block text-xss text-muted-foreground">
                {args.appId === 'apps-view' || args.appId === 'apps'
                  ? t('Katalog & eksplorasi aplikasi resmi Anticeil')
                  : t('Mode: Standalone Workspace (Layar Penuh Mandiri)')}
              </span>
            </div>
          </div>

          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
              <CheckCircle2 className="size-3.5" /> {t('Diluncurkan')}
            </span>
          )}
        </div>

        {!isExecuted && !isCancelled && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={onExecute}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1.5 cursor-pointer shadow-xs"
            >
              <Play className="size-3 fill-current" /> {t('Buka Aplikasi Sekarang')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              {t('Batalkan')}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (toolCall.function.name === 'send_colony_channel_message') {
    const args = toolCall.parsedArgs as SendColonyChannelMessageArgs;
    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Megaphone className="size-4" />
            <div>
              <span className="text-xs font-bold text-foreground">
                {t('Kirim Pesan ke Saluran #{{channel}}', { channel: args.channelName })}
              </span>
              <span className="block text-xss text-muted-foreground">
                {t('Colony:')} {args.colonyName}
              </span>
            </div>
          </div>

          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
              <CheckCircle2 className="size-3.5" /> {t('Terkirim')}
            </span>
          )}
        </div>

        <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90">
          "{args.content}"
        </div>

        {!isExecuted && !isCancelled && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={onExecute}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1 cursor-pointer"
            >
              <Send className="size-3" />{' '}
              {t('Kirim ke #{{channel}} Sekarang', { channel: args.channelName })}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              {t('Batalkan')}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (toolCall.function.name === 'send_direct_message') {
    const args = toolCall.parsedArgs as SendDirectMessageArgs;
    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="size-4" />
            <div>
              <span className="text-xs font-bold text-foreground">
                {t('Kirim Pesan Langsung (DM)')}
              </span>
              <span className="block text-xss text-muted-foreground">
                {t('Penerima:')} {args.recipient}
              </span>
            </div>
          </div>

          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
              <CheckCircle2 className="size-3.5" /> {t('Terkirim')}
            </span>
          )}
        </div>

        <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90">
          "{args.content}"
        </div>

        {!isExecuted && !isCancelled && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={onExecute}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1 cursor-pointer"
            >
              <Send className="size-3" /> {t('Kirim DM Sekarang')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              {t('Batalkan')}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (toolCall.function.name === 'organize_folders') {
    const args = isOrganizeFoldersArgs(toolCall.parsedArgs) ? toolCall.parsedArgs : null;
    const plan = toolCall.result?.folderPlan;
    const isApplied = Boolean(plan?.appliedAt && !plan?.undoneAt);
    const isUndone = Boolean(plan?.undoneAt);
    const hasChanges = Boolean(
      plan && plan.folders.some((folder) => folder.isNew || folder.addItemIds.length > 0),
    );

    return (
      <div className="p-3 rounded-xl bg-card border border-primary/30 flex flex-col gap-2.5 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="size-7 rounded-lg bg-primary/20 text-primary flex items-center justify-center shrink-0">
              <FolderPlus className="size-3.5" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {t('Rapikan Folder Chat')}
              </span>
              <span className="block text-xss text-muted-foreground truncate">
                {plan
                  ? t('{{count}} folder diusulkan', { count: plan.folders.length })
                  : t('Atlas akan mengusulkan pengelompokan chat ke folder.')}
              </span>
            </div>
          </div>

          {isApplied && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
              <CheckCircle2 className="size-3.5" /> {t('Diterapkan')}
            </span>
          )}
          {isUndone && (
            <span className="flex items-center gap-1 text-2xs font-bold text-muted-foreground bg-muted px-2 py-0.5 rounded-full border border-border shrink-0">
              <Undo2 className="size-3.5" /> {t('Diurungkan')}
            </span>
          )}
        </div>

        {!plan && args && (
          <div className="flex flex-wrap gap-1">
            {args.folders.map((folder) => (
              <span
                key={folder.name}
                className="text-2xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border/50"
              >
                {folder.name} · {folder.items.length}
              </span>
            ))}
          </div>
        )}

        {plan && (
          <div className="space-y-1.5">
            {plan.folders.map((folder) => (
              <div
                key={folder.name}
                className="rounded-lg border border-border/50 bg-background/60 p-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-foreground truncate">{folder.name}</span>
                  <span className="text-2xs text-muted-foreground shrink-0">
                    {folder.isNew ? t('Folder baru') : t('Folder lama')} · {folder.items.length}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {folder.items.slice(0, 8).map((item) => (
                    <span
                      key={item.id}
                      className="text-2xs px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground"
                    >
                      {item.name}
                    </span>
                  ))}
                  {folder.items.length > 8 && (
                    <span className="text-2xs px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                      {t('+{{count}} lagi', { count: folder.items.length - 8 })}
                    </span>
                  )}
                </div>
                {folder.alreadyItemIds.length > 0 && (
                  <span className="mt-1 block text-2xs text-muted-foreground">
                    {t('{{count}} item sudah ada di folder ini', {
                      count: folder.alreadyItemIds.length,
                    })}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {plan && plan.unresolved.length > 0 && (
          <div className="flex items-start gap-1.5 text-2xs text-warning-text">
            <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
            <span>{t('Tidak ditemukan: {{items}}', { items: plan.unresolved.join(', ') })}</span>
          </div>
        )}

        {plan?.summary && (
          <p className="text-2xs text-muted-foreground leading-relaxed">{plan.summary}</p>
        )}

        {!isExecuted && !isCancelled && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={onExecute}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1.5 cursor-pointer shadow-xs"
            >
              <FolderPlus className="size-3" /> {t('Buat Rencana Folder')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              {t('Batalkan')}
            </Button>
          </div>
        )}

        {isExecuted && plan && !isApplied && !isUndone && hasChanges && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={() => runAction(onApplyFolderPlan)}
              disabled={isBusy}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1.5 cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="size-3" /> {t('Terapkan Folder')}
            </Button>
          </div>
        )}

        {isExecuted && plan && !isApplied && !isUndone && !hasChanges && (
          <p className="text-2xs text-muted-foreground">
            {t('Semua item sudah ada di folder.')}
          </p>
        )}

        {isApplied && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => runAction(onUndoFolderPlan)}
              disabled={isBusy}
              className="text-xs h-7 text-muted-foreground hover:text-foreground gap-1.5"
            >
              <Undo2 className="size-3" /> {t('Urungkan')}
            </Button>
          </div>
        )}

        {isExecuted && toolCall.result?.message && (
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {toolCall.result.message}
          </p>
        )}
      </div>
    );
  }

  if (toolCall.function.name === 'github_mcp_action') {
    const args = (toolCall.parsedArgs || {}) as Record<string, any>;
    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch className="size-4" />
            <div>
              <span className="text-xs font-bold text-foreground">
                {t('Aksi GitHub MCP ({{action}})', { action: args.action || 'query' })}
              </span>
              {(args.owner || args.repo) && (
                <span className="block text-xss text-muted-foreground">
                  {[args.owner, args.repo].filter(Boolean).join('/')}
                </span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
              <CheckCircle2 className="size-3.5" /> {t('Dijalankan')}
            </span>
          )}
        </div>
        {toolCall.result?.message && (
          <pre className="p-2 rounded bg-background border border-border/40 text-2xs font-mono text-foreground/90 whitespace-pre-wrap max-h-40 overflow-y-auto">
            {toolCall.result.message}
          </pre>
        )}
        {!isExecuted && !isCancelled && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={onExecute}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1 cursor-pointer"
            >
              {t('Jalankan Aksi GitHub')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              {t('Batalkan')}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return null;
}
