import { toast } from 'sonner';
import { api } from '@/lib/api';
import { getActiveUserId } from '@/lib/github-oauth';
import type {
  AiMessage,
  AiSession,
  AiToolCall,
  LaunchAppArgs,
  SendColonyChannelMessageArgs,
  SendDirectMessageArgs,
} from '../types';

export interface UseAtlasToolExecutionOptions {
  activeSession: AiSession | null;
  currentUser?: { id?: string } | null;
  colonies: Array<{ id: string; name: string }>;
  channels: Array<{ id: string; name: string }>;
  onOpenApps?: () => void;
  onLaunchActivity?: (appId: string, fromChat?: boolean, channelId?: string, colonyId?: string) => void;
  onLaunchStandalone?: (appId: string) => void;
  onSendMessageToChannel?: (channelId: string, content: string) => Promise<any> | any;
  onSendDirectMessage?: (recipientIdOrName: string, content: string) => Promise<any> | any;
  onUpdateSessionMessages: (sessionId: string, messages: AiMessage[]) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useAtlasToolExecution({
  activeSession,
  currentUser,
  colonies,
  channels,
  onOpenApps,
  onLaunchActivity,
  onLaunchStandalone,
  onSendMessageToChannel,
  onSendDirectMessage,
  onUpdateSessionMessages,
  t,
}: UseAtlasToolExecutionOptions) {
  const updateToolCallStatus = (
    messageId: string,
    toolCallId: string,
    status: 'executed' | 'cancelled',
    result?: any,
  ) => {
    if (!activeSession) return;
    const updated = activeSession.messages.map((m) => {
      if (m.id !== messageId || !m.toolCalls) return m;
      return {
        ...m,
        toolCalls: m.toolCalls.map((tc) =>
          tc.id === toolCallId ? { ...tc, status, result } : tc,
        ),
      };
    });
    onUpdateSessionMessages(activeSession.id, updated);
  };

  const handleExecuteTool = async (messageId: string, toolCall: AiToolCall) => {
    if (!activeSession) return;

    if (toolCall.function.name === 'launch_application') {
      const args = toolCall.parsedArgs as LaunchAppArgs;
      if (args.appId === 'apps-view' || args.appId === 'apps') {
        if (onOpenApps) {
          onOpenApps();
        } else if (typeof window !== 'undefined') {
          window.location.hash = '#apps';
          window.dispatchEvent(new CustomEvent('anticeil_navigate_view', { detail: 'apps' }));
        }
        toast.success(t('Halaman Aplikasi dibuka! 🚀'));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Halaman Aplikasi berhasil dibuka.'),
        });
        return;
      }

      const normalizedAppId =
        args.appId === 'jamspace-whiteboard'
          ? 'whiteboard'
          : args.appId === 'anticeil-chess'
            ? 'chess'
            : args.appId === 'share-screen'
              ? 'screenshare'
              : args.appId === 'charting'
                ? 'tradingview'
                : args.appId === 'platform' || args.appId === 'anticeil-platform' || args.appId === 'flow'
                  ? 'anticeil-flow'
                  : args.appId === 'youtube'
                    ? 'watch-together'
                    : args.appId;

      if (onLaunchStandalone) {
        const appName = args.appName || normalizedAppId;
        onLaunchStandalone(normalizedAppId);
        toast.success(t('Aplikasi {{appName}} dibuka dalam mode standalone! 🚀', { appName }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Aplikasi {{appName}} berhasil dibuka dalam mode standalone.', { appName }),
        });
      } else if (onLaunchActivity) {
        const appName = args.appName || normalizedAppId;
        onLaunchActivity(normalizedAppId, false);
        toast.success(t('Aplikasi {{appName}} diluncurkan! 🚀', { appName }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Aplikasi {{appName}} berhasil dibuka di workspace.', { appName }),
        });
      }
    } else if (toolCall.function.name === 'send_colony_channel_message') {
      const args = toolCall.parsedArgs as SendColonyChannelMessageArgs;
      const targetColony = colonies.find(
        (c) =>
          c.name.toLowerCase().includes(args.colonyName.toLowerCase()) ||
          args.colonyName.toLowerCase().includes(c.name.toLowerCase()),
      );
      const targetChannel = channels.find(
        (ch) =>
          ch.name.toLowerCase().includes(args.channelName.toLowerCase()) ||
          args.channelName.toLowerCase().includes(ch.name.toLowerCase()),
      );

      const channelId = targetChannel?.id || 'general';
      try {
        if (onSendMessageToChannel) {
          await onSendMessageToChannel(channelId, args.content);
        }
        toast.success(t('Pesan berhasil dikirim ke #{{channel}}!', { channel: args.channelName }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Terkirim ke #{{channel}} di {{colony}}.', {
            channel: args.channelName,
            colony: targetColony?.name || args.colonyName,
          }),
          targetId: channelId,
        });
      } catch (e) {
        toast.error(t('Gagal mengirim pesan ke saluran.'));
      }
    } else if (toolCall.function.name === 'send_direct_message') {
      const args = toolCall.parsedArgs as SendDirectMessageArgs;
      try {
        if (onSendDirectMessage) {
          await onSendDirectMessage(args.recipient, args.content);
        }
        toast.success(t('Pesan langsung berhasil dikirim ke {{recipient}}!', { recipient: args.recipient }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Pesan langsung terkirim ke {{recipient}}.', { recipient: args.recipient }),
        });
      } catch (e) {
        toast.error(t('Gagal mengirim pesan langsung.'));
      }
    } else if (toolCall.function.name === 'github_mcp_action') {
      const args = (toolCall.parsedArgs || {}) as Record<string, any>;
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/github/mcp',
          { ...args, userId: getActiveUserId(currentUser?.id) },
        );
        const summary = typeof res?.data === 'string'
          ? res.data
          : JSON.stringify(res?.data, null, 2).slice(0, 800);
        toast.success(t('MCP GitHub ({{action}}) berhasil dijalankan!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary || t('Tool GitHub {{action}} berhasil.', { action: args.action }),
        });
      } catch (err: any) {
        toast.error(err?.response?.data?.message || err?.message || t('Gagal menjalankan MCP GitHub. Pastikan konektor GitHub sudah terhubung.'));
      }
    }
  };

  return { handleExecuteTool, updateToolCallStatus };
}
