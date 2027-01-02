import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { getActiveUserId } from '@/shared/api/auth/github-oauth';
import { runLocalChromeAction, type ChromeActionInput } from '@/shared/api/atlas-agent/chrome-browser-desktop';
import type { AiMessage, AiToolCall } from '@/shared/contracts/atlas-agent/index';
import {
  formatCalendarResult,
  formatDocsResult,
  formatDriveResult,
  formatGmailResult,
  formatNotionResult,
  formatSheetsResult,
  formatSlidesResult,
  formatYouTubeResult,
  toCalendarActionArgs,
  toDocsActionArgs,
  toDriveActionArgs,
  toGmailActionArgs,
  toNotionActionArgs,
  toSheetsActionArgs,
  toSlidesActionArgs,
  toYouTubeActionArgs,
} from './action-helpers';

export type UpdateToolCallStatus = (
  messageId: string,
  toolCallId: string,
  status: 'executed' | 'cancelled',
  result?: any,
) => AiMessage[] | null;

const INTEGRATION_TOOL_NAMES = new Set([
  'github_mcp_action',
  'calendar_action',
  'notion_action',
  'youtube_action',
  'gmail_action',
  'drive_action',
  'sheets_action',
  'docs_action',
  'slides_action',
  'chrome_browser_action',
]);

export function isIntegrationTool(name: string): boolean {
  return INTEGRATION_TOOL_NAMES.has(name);
}

export async function runIntegrationTool(params: {
  name: string;
  toolCall: AiToolCall;
  messageId: string;
  currentUser?: { id?: string } | null;
  updateToolCallStatus: UpdateToolCallStatus;
  t: (key: string, params?: Record<string, any>) => string;
}): Promise<void> {
  const { toolCall, messageId, currentUser, updateToolCallStatus, t } = params;

  if (toolCall.function.name === 'github_mcp_action') {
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
        toast.error(err?.response?.data?.message || err?.message || t('Gagal menjalankan MCP GitHub. Pastikan aplikasi GitHub sudah terhubung.'));
      }
    } else if (toolCall.function.name === 'calendar_action') {
      const args = toCalendarActionArgs(toolCall.parsedArgs);
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/creator/calendar/events',
          args,
        );
        const summary = formatCalendarResult(args.action, res?.data);
        toast.success(t('Google Calendar ({{action}}) berhasil dibaca!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary,
        });
      } catch (err: any) {
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            t('Gagal membaca Google Calendar. Pastikan Calendar sudah terhubung.'),
        );
      }
    } else if (toolCall.function.name === 'notion_action') {
      const args = toNotionActionArgs(toolCall.parsedArgs);
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/notion/action',
          args,
        );
        const summary = formatNotionResult(args.action, res?.data);
        toast.success(t('Notion ({{action}}) berhasil!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary,
        });
      } catch (err: any) {
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            t('Gagal menjalankan aksi Notion. Pastikan Notion sudah terhubung.'),
        );
      }
    } else if (toolCall.function.name === 'youtube_action') {
      const args = toYouTubeActionArgs(toolCall.parsedArgs);
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/youtube/action',
          args,
        );
        const summary = formatYouTubeResult(args.action, res?.data);
        toast.success(t('YouTube ({{action}}) berhasil!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary,
        });
      } catch (err: any) {
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            t('Gagal menjalankan aksi YouTube. Pastikan YouTube sudah terhubung.'),
        );
      }
    } else if (toolCall.function.name === 'gmail_action') {
      const args = toGmailActionArgs(toolCall.parsedArgs);
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/gmail/action',
          args,
        );
        const summary = formatGmailResult(args.action, res?.data);
        toast.success(t('Gmail ({{action}}) berhasil!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary,
        });
      } catch (err: any) {
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            t('Gagal menjalankan aksi Gmail. Pastikan Gmail sudah terhubung.'),
        );
      }
    } else if (toolCall.function.name === 'drive_action') {
      const args = toDriveActionArgs(toolCall.parsedArgs);
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/drive/action',
          args,
        );
        const summary = formatDriveResult(args.action, res?.data);
        toast.success(t('Google Drive ({{action}}) berhasil!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary,
        });
      } catch (err: any) {
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            t('Gagal menjalankan aksi Google Drive. Pastikan Drive sudah terhubung.'),
        );
      }
    } else if (toolCall.function.name === 'sheets_action') {
      const args = toSheetsActionArgs(toolCall.parsedArgs);
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/sheets/action',
          args,
        );
        const summary = formatSheetsResult(args.action, res?.data);
        toast.success(t('Google Sheets ({{action}}) berhasil!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary,
        });
      } catch (err: any) {
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            t('Gagal menjalankan aksi Google Sheets. Pastikan Drive/Sheets sudah terhubung.'),
        );
      }
    } else if (toolCall.function.name === 'docs_action') {
      const args = toDocsActionArgs(toolCall.parsedArgs);
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/docs/action',
          args,
        );
        const summary = formatDocsResult(args.action, res?.data);
        toast.success(t('Google Docs ({{action}}) berhasil!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary,
        });
      } catch (err: any) {
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            t('Gagal menjalankan aksi Google Docs. Pastikan Drive/Docs sudah terhubung.'),
        );
      }
    } else if (toolCall.function.name === 'slides_action') {
      const args = toSlidesActionArgs(toolCall.parsedArgs);
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/slides/action',
          args,
        );
        const summary = formatSlidesResult(args.action, res?.data);
        toast.success(t('Google Slides ({{action}}) berhasil!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary,
        });
      } catch (err: any) {
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            t('Gagal menjalankan aksi Google Slides. Pastikan Drive/Slides sudah terhubung.'),
        );
      }
    } else if (toolCall.function.name === 'chrome_browser_action') {
      const args = (toolCall.parsedArgs || {}) as ChromeActionInput;
      try {
        const res = await runLocalChromeAction({
          action: args.action || 'screenshot',
          url: args.url,
          selector: args.selector,
          text: args.text,
          x: args.x,
          y: args.y,
          deltaY: args.deltaY,
        });
        toast.success(t('Chrome Browser: {{summary}}', { summary: res.summary || res.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: `${res.summary}${res.url ? `\nURL: ${res.url}` : ''}`,
        });
      } catch (err: any) {
        toast.error(
          err?.message ||
            t('Gagal menjalankan otomatisasi Chrome Browser lokal.'),
        );
      }
    }
}
