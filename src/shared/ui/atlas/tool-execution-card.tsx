import {
  CalendarDays,
  FileText,
  GitBranch,
  Globe,
  HardDrive,
  Mail,
  Megaphone,
  NotebookText,
  Presentation,
  Send,
  Table2,
  Youtube,
} from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import type {
  AiToolCall,
  SendColonyChannelMessageArgs,
  SendDirectMessageArgs,
} from '@/shared/contracts/atlas-agent/index';
import { IntegrationToolCard } from './tool-execution/integration-tool-card';
import { LaunchAppToolCard } from './tool-execution/launch-app-tool-card';
import { McpToolCard } from './tool-execution/mcp-tool-card';
import { MessageToolCard } from './tool-execution/message-tool-card';
import { OrganizeFoldersToolCard } from './tool-execution/organize-folders-tool-card';
import {
  toCalendarPreview,
  toDocsPreview,
  toDrivePreview,
  toGmailPreview,
  toNotionPreview,
  toSheetsPreview,
  toSlidesPreview,
  toYouTubePreview,
} from './tool-execution/previews';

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
  const isExecuted = toolCall.status === 'executed';
  const isCancelled = toolCall.status === 'cancelled';
  const message = toolCall.result?.message;
  const name = toolCall.function.name;

  if (name.startsWith('mcp__')) {
    return (
      <McpToolCard
        toolCall={toolCall}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
      />
    );
  }

  if (name === 'launch_application') {
    return (
      <LaunchAppToolCard
        toolCall={toolCall}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
      />
    );
  }

  if (name === 'send_colony_channel_message') {
    const args = toolCall.parsedArgs as SendColonyChannelMessageArgs;

    return (
      <MessageToolCard
        icon={<Megaphone className="size-4" />}
        title={t('Kirim Pesan ke Saluran #{{channel}}', { channel: args.channelName })}
        subtitle={`${t('Colony:')} ${args.colonyName}`}
        content={args.content}
        executedLabel={t('Terkirim')}
        executeLabel={t('Kirim ke #{{channel}} Sekarang', { channel: args.channelName })}
        executeIcon={<Send className="size-3" />}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
      />
    );
  }

  if (name === 'send_direct_message') {
    const args = toolCall.parsedArgs as SendDirectMessageArgs;

    return (
      <MessageToolCard
        icon={<Mail className="size-4" />}
        title={t('Kirim Pesan Langsung (DM)')}
        subtitle={`${t('Penerima:')} ${args.recipient}`}
        content={args.content}
        executedLabel={t('Terkirim')}
        executeLabel={t('Kirim DM Sekarang')}
        executeIcon={<Send className="size-3" />}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
      />
    );
  }

  if (name === 'organize_folders') {
    return (
      <OrganizeFoldersToolCard
        toolCall={toolCall}
        onExecute={onExecute}
        onCancel={onCancel}
        onApplyFolderPlan={onApplyFolderPlan}
        onUndoFolderPlan={onUndoFolderPlan}
      />
    );
  }

  if (name === 'chrome_browser_action') {
    const args = (toolCall.parsedArgs || {}) as Record<string, any>;
    const detail = [args.action, args.url, args.selector, args.text].filter(Boolean).join(' • ');
    return (
      <IntegrationToolCard
        icon={<Globe className="size-4 shrink-0" />}
        title={t('Chrome Browser (Lokal): {{action}}', { action: args.action || 'action' })}
        detail={detail}
        message={message}
        executedLabel={t('Selesai')}
        executeLabel={t('Jalankan di Chrome Lokal')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
      />
    );
  }

  if (name === 'calendar_action') {
    const args = toCalendarPreview(toolCall.parsedArgs);
    const isCreate = args.action === 'create_event';
    const schedule = [args.start, args.end, args.location].filter(Boolean).join(' • ');

    return (
      <IntegrationToolCard
        icon={<CalendarDays className="size-4 shrink-0" />}
        title={
          isCreate
            ? t('Buat Event Calendar: {{summary}}', { summary: args.summary || '-' })
            : t('Baca Google Calendar ({{action}})', { action: args.action })
        }
        detail={schedule || undefined}
        executedLabel={isCreate ? t('Dibuat') : t('Dibaca')}
        executeLabel={isCreate ? t('Buat Event Sekarang') : t('Baca Calendar')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
        message={message}
      >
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
      </IntegrationToolCard>
    );
  }

  if (name === 'notion_action') {
    const args = toNotionPreview(toolCall.parsedArgs);
    const isWrite = ['create_page', 'append_content', 'update_title'].includes(args.action);
    const detail = args.title || args.query || args.pageId || args.parentPageId;

    return (
      <IntegrationToolCard
        icon={<NotebookText className="size-4 shrink-0" />}
        title={
          isWrite
            ? t('Tulis ke Notion: {{action}}', { action: args.action })
            : t('Baca Notion: {{action}}', { action: args.action })
        }
        detail={detail || undefined}
        executedLabel={isWrite ? t('Dijalankan') : t('Dibaca')}
        executeLabel={isWrite ? t('Jalankan Sekarang') : t('Baca Notion')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
        message={message}
      >
        {args.content && (
          <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90 max-h-24 overflow-y-auto whitespace-pre-wrap">
            {args.content.slice(0, 400)}
          </div>
        )}
      </IntegrationToolCard>
    );
  }

  if (name === 'youtube_action') {
    const args = toYouTubePreview(toolCall.parsedArgs);
    const detail = args.query || args.videoId || args.videoIds;

    return (
      <IntegrationToolCard
        icon={<Youtube className="size-4 shrink-0" />}
        title={t('YouTube: {{action}}', { action: args.action })}
        detail={detail || undefined}
        executedLabel={t('Dijalankan')}
        executeLabel={t('Jalankan')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
        message={message}
      />
    );
  }

  if (name === 'gmail_action') {
    const args = toGmailPreview(toolCall.parsedArgs);
    const detail = args.query || args.messageId;

    return (
      <IntegrationToolCard
        icon={<Mail className="size-4 shrink-0" />}
        title={t('Gmail: {{action}}', { action: args.action })}
        detail={detail || undefined}
        executedLabel={t('Dijalankan')}
        executeLabel={t('Jalankan')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
        message={message}
      />
    );
  }

  if (name === 'drive_action') {
    const args = toDrivePreview(toolCall.parsedArgs);
    const detail = args.query || args.fileId;

    return (
      <IntegrationToolCard
        icon={<HardDrive className="size-4 shrink-0" />}
        title={t('Google Drive: {{action}}', { action: args.action })}
        detail={detail || undefined}
        executedLabel={t('Dijalankan')}
        executeLabel={t('Jalankan')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
        message={message}
      />
    );
  }

  if (name === 'sheets_action') {
    const args = toSheetsPreview(toolCall.parsedArgs);
    const detail = args.range || args.spreadsheetId || args.title;

    return (
      <IntegrationToolCard
        icon={<Table2 className="size-4 shrink-0" />}
        title={t('Google Sheets: {{action}}', { action: args.action })}
        detail={detail || undefined}
        executedLabel={t('Dijalankan')}
        executeLabel={t('Jalankan')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
        message={message}
      >
        {args.rowCount > 0 && (
          <span className="text-2xs text-muted-foreground">
            {t('{{count}} baris data', { count: args.rowCount })}
          </span>
        )}
      </IntegrationToolCard>
    );
  }

  if (name === 'docs_action') {
    const args = toDocsPreview(toolCall.parsedArgs);
    const detail = args.title || args.documentId;

    return (
      <IntegrationToolCard
        icon={<FileText className="size-4 shrink-0" />}
        title={t('Google Docs: {{action}}', { action: args.action })}
        detail={detail || undefined}
        executedLabel={t('Dijalankan')}
        executeLabel={t('Jalankan')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
        message={message}
      >
        {args.text && (
          <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90 max-h-24 overflow-y-auto whitespace-pre-wrap">
            {args.text.slice(0, 400)}
          </div>
        )}
      </IntegrationToolCard>
    );
  }

  if (name === 'slides_action') {
    const args = toSlidesPreview(toolCall.parsedArgs);
    const detail = args.title || args.presentationId;

    return (
      <IntegrationToolCard
        icon={<Presentation className="size-4 shrink-0" />}
        title={t('Google Slides: {{action}}', { action: args.action })}
        detail={detail || undefined}
        executedLabel={t('Dijalankan')}
        executeLabel={t('Jalankan')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
        message={message}
      >
        {args.body && (
          <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90 max-h-24 overflow-y-auto whitespace-pre-wrap">
            {args.body.slice(0, 400)}
          </div>
        )}
      </IntegrationToolCard>
    );
  }

  if (name === 'github_mcp_action') {
    const args = (toolCall.parsedArgs || {}) as Record<string, any>;
    const detail = [args.owner, args.repo].filter(Boolean).join('/');

    return (
      <IntegrationToolCard
        icon={<GitBranch className="size-4" />}
        title={t('Aksi GitHub MCP ({{action}})', { action: args.action || 'query' })}
        detail={detail || undefined}
        executedLabel={t('Dijalankan')}
        executeLabel={t('Jalankan Aksi GitHub')}
        isExecuted={isExecuted}
        isCancelled={isCancelled}
        onExecute={onExecute}
        onCancel={onCancel}
        message={message}
      />
    );
  }

  return null;
}
