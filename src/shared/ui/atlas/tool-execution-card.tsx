import { useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  FolderPlus,
  FileText,
  GitBranch,
  HardDrive,
  Mail,
  Megaphone,
  NotebookText,
  Play,
  Plug,
  Presentation,
  Send,
  Table2,
  Undo2,
  Youtube,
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

function toCalendarPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'list_events',
    summary: typeof record.summary === 'string' ? record.summary : '',
    start: typeof record.start === 'string' ? record.start : '',
    end: typeof record.end === 'string' ? record.end : '',
    location: typeof record.location === 'string' ? record.location : '',
    attendees: Array.isArray(record.attendees)
      ? record.attendees.filter((item): item is string => typeof item === 'string')
      : [],
  };
}

function toNotionPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'search',
    query: typeof record.query === 'string' ? record.query : '',
    pageId: typeof record.pageId === 'string' ? record.pageId : '',
    parentPageId: typeof record.parentPageId === 'string' ? record.parentPageId : '',
    title: typeof record.title === 'string' ? record.title : '',
    content: typeof record.content === 'string' ? record.content : '',
  };
}

function toYouTubePreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'channel_info',
    query: typeof record.query === 'string' ? record.query : '',
    videoIds: typeof record.videoIds === 'string' ? record.videoIds : '',
    videoId: typeof record.videoId === 'string' ? record.videoId : '',
  };
}

function toGmailPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'list_messages',
    query: typeof record.query === 'string' ? record.query : '',
    messageId: typeof record.messageId === 'string' ? record.messageId : '',
  };
}

function toDrivePreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'list_files',
    query: typeof record.query === 'string' ? record.query : '',
    fileId: typeof record.fileId === 'string' ? record.fileId : '',
  };
}

function toSheetsPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'read_range',
    spreadsheetId: typeof record.spreadsheetId === 'string' ? record.spreadsheetId : '',
    range: typeof record.range === 'string' ? record.range : '',
    title: typeof record.title === 'string' ? record.title : '',
    rowCount: Array.isArray(record.values) ? record.values.length : 0,
  };
}

function toDocsPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'get_document',
    documentId: typeof record.documentId === 'string' ? record.documentId : '',
    title: typeof record.title === 'string' ? record.title : '',
    text: typeof record.text === 'string' ? record.text : '',
  };
}

function toSlidesPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'get_presentation',
    presentationId: typeof record.presentationId === 'string' ? record.presentationId : '',
    title: typeof record.title === 'string' ? record.title : '',
    body: typeof record.body === 'string' ? record.body : '',
  };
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

  if (toolCall.function.name.startsWith('mcp__')) {
    const [, serverId, ...toolParts] = toolCall.function.name.split('__');
    const toolLabel = toolParts.join('__');
    const argsText = JSON.stringify(toolCall.parsedArgs ?? {}, null, 2).slice(0, 600);

    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Plug className="size-4 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {t('Tool MCP: {{tool}}', { tool: toolLabel })}
              </span>
              <span className="block text-xss text-muted-foreground truncate">{serverId}</span>
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
              <CheckCircle2 className="size-3.5" /> {t('Dijalankan')}
            </span>
          )}
        </div>

        <pre className="p-2 rounded bg-background border border-border/40 text-2xs font-mono text-foreground/90 whitespace-pre-wrap max-h-32 overflow-y-auto">
          {argsText}
        </pre>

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
              {t('Jalankan')}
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
                {args.appId === 'antapps-view' || args.appId === 'apps'
                  ? t('Buka: Aplikasi')
                  : t('Luncurkan Aplikasi: {{appName}}', { appName: args.appName || args.appId })}
              </span>
              <span className="block text-xss text-muted-foreground">
                {args.appId === 'antapps-view' || args.appId === 'apps'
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

  if (toolCall.function.name === 'calendar_action') {
    const args = toCalendarPreview(toolCall.parsedArgs);
    const isCreate = args.action === 'create_event';
    const schedule = [args.start, args.end, args.location].filter(Boolean).join(' • ');

    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarDays className="size-4 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {isCreate
                  ? t('Buat Event Calendar: {{summary}}', { summary: args.summary || '-' })
                  : t('Baca Google Calendar ({{action}})', { action: args.action })}
              </span>
              {schedule && (
                <span className="block text-xss text-muted-foreground truncate">{schedule}</span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
              <CheckCircle2 className="size-3.5" /> {isCreate ? t('Dibuat') : t('Dibaca')}
            </span>
          )}
        </div>

        {args.attendees.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {args.attendees.slice(0, 6).map((email) => (
              <span
                key={email}
                className="text-2xs px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground"
              >
                {email}
              </span>
            ))}
          </div>
        )}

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
              {isCreate ? t('Buat Event Sekarang') : t('Baca Calendar')}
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

  if (toolCall.function.name === 'notion_action') {
    const args = toNotionPreview(toolCall.parsedArgs);
    const isWrite = ['create_page', 'append_content', 'update_title'].includes(args.action);
    const detail = args.title || args.query || args.pageId || args.parentPageId;

    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <NotebookText className="size-4 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {isWrite
                  ? t('Tulis ke Notion: {{action}}', { action: args.action })
                  : t('Baca Notion: {{action}}', { action: args.action })}
              </span>
              {detail && (
                <span className="block text-xss text-muted-foreground truncate">{detail}</span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
              <CheckCircle2 className="size-3.5" /> {isWrite ? t('Dijalankan') : t('Dibaca')}
            </span>
          )}
        </div>

        {args.content && (
          <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90 max-h-24 overflow-y-auto whitespace-pre-wrap">
            {args.content.slice(0, 400)}
          </div>
        )}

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
              {isWrite ? t('Jalankan Sekarang') : t('Baca Notion')}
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

  if (toolCall.function.name === 'youtube_action') {
    const args = toYouTubePreview(toolCall.parsedArgs);
    const detail = args.query || args.videoId || args.videoIds;

    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Youtube className="size-4 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {t('YouTube: {{action}}', { action: args.action })}
              </span>
              {detail && (
                <span className="block text-xss text-muted-foreground truncate">{detail}</span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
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
              {t('Jalankan')}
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

  if (toolCall.function.name === 'gmail_action') {
    const args = toGmailPreview(toolCall.parsedArgs);
    const detail = args.query || args.messageId;

    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Mail className="size-4 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {t('Gmail: {{action}}', { action: args.action })}
              </span>
              {detail && (
                <span className="block text-xss text-muted-foreground truncate">{detail}</span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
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
              {t('Jalankan')}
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

  if (toolCall.function.name === 'drive_action') {
    const args = toDrivePreview(toolCall.parsedArgs);
    const detail = args.query || args.fileId;

    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <HardDrive className="size-4 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {t('Google Drive: {{action}}', { action: args.action })}
              </span>
              {detail && (
                <span className="block text-xss text-muted-foreground truncate">{detail}</span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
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
              {t('Jalankan')}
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

  if (toolCall.function.name === 'sheets_action') {
    const args = toSheetsPreview(toolCall.parsedArgs);
    const detail = args.range || args.spreadsheetId || args.title;

    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Table2 className="size-4 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {t('Google Sheets: {{action}}', { action: args.action })}
              </span>
              {detail && (
                <span className="block text-xss text-muted-foreground truncate">{detail}</span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
              <CheckCircle2 className="size-3.5" /> {t('Dijalankan')}
            </span>
          )}
        </div>

        {args.rowCount > 0 && (
          <span className="text-2xs text-muted-foreground">
            {t('{{count}} baris data', { count: args.rowCount })}
          </span>
        )}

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
              {t('Jalankan')}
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

  if (toolCall.function.name === 'docs_action') {
    const args = toDocsPreview(toolCall.parsedArgs);
    const detail = args.title || args.documentId;

    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="size-4 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {t('Google Docs: {{action}}', { action: args.action })}
              </span>
              {detail && (
                <span className="block text-xss text-muted-foreground truncate">{detail}</span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
              <CheckCircle2 className="size-3.5" /> {t('Dijalankan')}
            </span>
          )}
        </div>

        {args.text && (
          <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90 max-h-24 overflow-y-auto whitespace-pre-wrap">
            {args.text.slice(0, 400)}
          </div>
        )}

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
              {t('Jalankan')}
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

  if (toolCall.function.name === 'slides_action') {
    const args = toSlidesPreview(toolCall.parsedArgs);
    const detail = args.title || args.presentationId;

    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Presentation className="size-4 shrink-0" />
            <div className="min-w-0">
              <span className="text-xs font-bold text-foreground block truncate">
                {t('Google Slides: {{action}}', { action: args.action })}
              </span>
              {detail && (
                <span className="block text-xss text-muted-foreground truncate">{detail}</span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-2xs font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20 shrink-0">
              <CheckCircle2 className="size-3.5" /> {t('Dijalankan')}
            </span>
          )}
        </div>

        {args.body && (
          <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90 max-h-24 overflow-y-auto whitespace-pre-wrap">
            {args.body.slice(0, 400)}
          </div>
        )}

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
              {t('Jalankan')}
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
