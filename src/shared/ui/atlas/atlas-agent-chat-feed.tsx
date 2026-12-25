import type React from 'react';
import { Loader2, Undo2 } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import type { AiArtifact, AiMessage, AiToolCall } from '@/shared/contracts/atlas-agent/index';
import { AiMarkdown } from '@/shared/ui/atlas/ai-markdown.tsx';
import { AiPromptCard, AI_COMMAND_PROMPTS } from '@/shared/ui/atlas/ai-prompt-card.tsx';
import { ToolExecutionCard } from '@/shared/ui/atlas/tool-execution-card.tsx';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';

type Translator = (key: string, params?: Record<string, any>) => string;

export function AtlasAgentChatFeed({
  messages,
  isLoading,
  messagesEndRef,
  currentUser,
  handleExecuteTool,
  updateToolCallStatus,
  applyFolderPlan,
  undoFolderPlan,
  setActiveArtifact,
  activeArtifact,
  onSendPrompt,
  onRevertMessage,
  horizontalPadding,
  modelLabel,
  t,
}: {
  messages: AiMessage[];
  isLoading: boolean;
  messagesEndRef: React.RefObject<HTMLDivElement>;
  currentUser: any;
  handleExecuteTool: (messageId: string, toolCall: AiToolCall) => void;
  updateToolCallStatus: (messageId: string, toolCallId: string, status: 'executed' | 'cancelled') => void;
  applyFolderPlan: (messageId: string, toolCall: AiToolCall) => void | Promise<void>;
  undoFolderPlan: (messageId: string, toolCall: AiToolCall) => void | Promise<void>;
  setActiveArtifact: (artifact: AiArtifact | null) => void;
  activeArtifact: AiArtifact | null;
  onSendPrompt: (prompt: string) => void;
  onRevertMessage: (messageId: string) => void;
  horizontalPadding?: string;
  modelLabel: string;
  t: Translator;
}) {
  return (
    <div
      className={cn(
        'flex-1 min-h-0 overflow-y-auto max-lg:scrollbar-none custom-scrollbar w-full',
        horizontalPadding || 'px-4 sm:px-6',
        LAYOUT_PAGE_SPACING.VERTICAL,
      )}
    >
      <div className="mx-auto w-full max-w-3xl space-y-4">
      {messages.length === 0 ? (
        <div className="max-w-2xl mx-auto py-8 sm:py-12 text-center space-y-6">
          <div className="flex justify-center">
            <div className="relative size-24 sm:size-28 flex items-center justify-center p-1 group">
              <img
                src="/atlas-head.png"
                alt={t('Atlas Mascot')}
                className="size-full object-contain filter drop-shadow-[0_8px_16px_rgba(37,99,235,0.25)] transition-transform duration-300 group-hover:scale-105"
              />
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
              {t('Atlas Agent - Asisten Pintar Anticeil')}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
              {t('Halo! Saya Atlas, maskot dan asisten pintar Anticeil. Tanyakan apa saja, perintahkan untuk membuka aplikasi, membuat Artifact interaktif (game, kalkulator, UI), atau mengelola ekosistem Anticeil Anda!')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left pt-2">
            {AI_COMMAND_PROMPTS.map((item) => (
              <AiPromptCard
                key={item.id}
                item={item}
                onClick={() => onSendPrompt(item.prompt)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="w-full space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.role !== 'user' && (
                <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5 p-0.5 overflow-hidden shadow-2xs">
                  <img src="/atlas-head.png" alt={t('Atlas')} className="size-full object-contain" />
                </div>
              )}

              <div
                className={`flex flex-col space-y-2 max-w-[92%] sm:max-w-[85%] lg:max-w-[80%] ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={cn(
                    'px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed',
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground font-medium rounded-tr-xs shadow-xs whitespace-pre-wrap'
                      : 'bg-card border border-border/60 text-foreground rounded-tl-xs shadow-xs',
                  )}
                >
                  {msg.role === 'user' ? (
                    msg.content
                  ) : (
                    <AiMarkdown
                      content={msg.content}
                      artifacts={msg.artifacts}
                      onOpenArtifact={(art) => setActiveArtifact(art)}
                      activeArtifactId={activeArtifact?.id}
                    />
                  )}

                  {msg.attachments && msg.attachments.length > 0 && (
                    <div
                      className={cn(
                        'flex flex-wrap gap-1.5',
                        msg.content && 'mt-2',
                        msg.role === 'user' && 'justify-end',
                      )}
                    >
                      {msg.attachments.map((attachment, index) =>
                        attachment.type === 'audio' ? (
                          <div
                            key={`${attachment.name}-${index}`}
                            className="flex flex-col gap-1.5 rounded-lg border border-border/60 bg-background/60 p-2 w-full max-w-xs"
                          >
                            <audio controls src={attachment.dataUrl} className="w-full h-9" />
                          </div>
                        ) : (
                          <img
                            key={`${attachment.name}-${index}`}
                            src={attachment.dataUrl}
                            alt={attachment.name}
                            className="max-h-40 max-w-full rounded-lg object-cover"
                          />
                        ),
                      )}
                    </div>
                  )}
                </div>

                {msg.toolCalls && msg.toolCalls.length > 0 && (
                  <div className="w-full space-y-2 mt-1">
                    {msg.toolCalls.map((tc) => (
                      <ToolExecutionCard
                        key={tc.id}
                        toolCall={tc}
                        onExecute={() => handleExecuteTool(msg.id, tc)}
                        onCancel={() => updateToolCallStatus(msg.id, tc.id, 'cancelled')}
                        onApplyFolderPlan={() => applyFolderPlan(msg.id, tc)}
                        onUndoFolderPlan={() => undoFolderPlan(msg.id, tc)}
                      />
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 px-1">
                  <span className="text-xss text-muted-foreground">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {msg.role === 'user' && !isLoading && (
                    <button
                      type="button"
                      onClick={() => onRevertMessage(msg.id)}
                      title={t('Kembalikan ke pesan ini dan edit ulang')}
                      aria-label={t('Kembalikan ke pesan ini dan edit ulang')}
                      className="inline-flex items-center text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Undo2 className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {msg.role === 'user' && (
                <CommunityAvatar
                  name={currentUser?.name || 'User'}
                  imageUrl={currentUser?.imageUrl}
                  size={32}
                  className="shrink-0 mt-0.5"
                />
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex gap-3 items-center text-muted-foreground text-xs py-2">
              <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 p-0.5 overflow-hidden">
                <img src="/atlas-head.png" alt={t('Atlas')} className="size-full object-contain" />
              </div>
              <div className="flex items-center gap-1.5 bg-card px-3 py-2 rounded-xl border border-border/40">
                <Loader2 className="size-3.5 animate-spin text-primary" />
                <span>{t('Atlas sedang memproses perintah dengan {{model}}...', { model: modelLabel })}</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      )}
      </div>
    </div>
  );
}
