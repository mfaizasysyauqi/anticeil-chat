import { CheckCircle2, Play, Send } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type {
  AiToolCall,
  LaunchAppArgs,
  SendColonyChannelMessageArgs,
  SendDirectMessageArgs,
} from '@/features/atlas-agent/domain/entities/index';
export function ToolExecutionCard({
  toolCall,
  onExecute,
  onCancel,
}: {
  toolCall: AiToolCall;
  onExecute: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const isExecuted = toolCall.status === 'executed';
  const isCancelled = toolCall.status === 'cancelled';

  if (toolCall.function.name === 'launch_application') {
    const args = toolCall.parsedArgs as LaunchAppArgs;
    return (
      <div className="p-3 rounded-xl bg-card border border-primary/30 flex flex-col gap-2.5 shadow-sm text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/20 text-primary flex items-center justify-center shrink-0">
              <Play className="w-3.5 h-3.5 fill-current" />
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
              <CheckCircle2 className="w-3.5 h-3.5" /> {t('Diluncurkan')}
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
              <Play className="w-3 h-3 fill-current" /> {t('Buka Aplikasi Sekarang')}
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
            <span className="text-base">📢</span>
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
              <CheckCircle2 className="w-3.5 h-3.5" /> {t('Terkirim')}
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
              <Send className="w-3 h-3" />{' '}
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
            <span className="text-base">✉️</span>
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
              <CheckCircle2 className="w-3.5 h-3.5" /> {t('Terkirim')}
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
              <Send className="w-3 h-3" /> {t('Kirim DM Sekarang')}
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
            <span className="text-base">🐙</span>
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
              <CheckCircle2 className="w-3.5 h-3.5" /> {t('Dijalankan')}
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
