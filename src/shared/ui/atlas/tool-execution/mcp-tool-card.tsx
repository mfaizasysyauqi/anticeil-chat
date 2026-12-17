import { CheckCircle2, Plug } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { AiToolCall } from '@/shared/contracts/atlas-agent/index';

interface McpToolCardProps {
  toolCall: AiToolCall;
  isExecuted: boolean;
  isCancelled: boolean;
  onExecute: () => void;
  onCancel: () => void;
}

export function McpToolCard({
  toolCall,
  isExecuted,
  isCancelled,
  onExecute,
  onCancel,
}: McpToolCardProps) {
  const { t } = useTranslation();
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
