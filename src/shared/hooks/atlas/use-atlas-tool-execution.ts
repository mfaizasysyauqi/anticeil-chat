import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { channelsApi } from '@/shared/api/channels/channels-api';
import { getActiveUserId } from '@/shared/api/auth/github-oauth';
import type {
  AiMessage,
  AiSession,
  AiToolCall,
  AiToolName,
  CalendarActionArgs,
  FolderPlanItem,
  GetMeetingNoteArgs,
  LaunchAppArgs,
  MeetingNoteContent,
  MeetingNoteSearchHit,
  NotionActionArgs,
  OrganizeFoldersArgs,
  SearchMeetingNotesArgs,
  SendColonyChannelMessageArgs,
  SendDirectMessageArgs,
} from '@/shared/contracts/atlas-agent/index';
import type { FolderOrganizer } from '@/shared/hooks/folders/use-folder-organizer';

export interface UseAtlasToolExecutionOptions {
  activeSession: AiSession | null;
  currentUser?: { id?: string } | null;
  colonies: Array<{ id: string; name: string }>;
  channels: Array<{ id: string; name: string; colonyId?: string; type?: string }>;
  onOpenApps?: () => void;
  onLaunchAntApp?: (appId: string, fromChat?: boolean, channelId?: string, colonyId?: string) => void;
  onLaunchStandalone?: (appId: string) => void;
  onSendMessageToChannel?: (channelId: string, content: string) => Promise<any> | any;
  onSendDirectMessage?: (recipientIdOrName: string, content: string) => Promise<any> | any;
  onSearchMeetingNotes?: (args: SearchMeetingNotesArgs) => MeetingNoteSearchHit[];
  onGetMeetingNote?: (args: GetMeetingNoteArgs) => MeetingNoteContent | null;
  folderOrganizer?: FolderOrganizer;
  folderCandidates?: FolderPlanItem[];
  onToolResult?: (payload: {
    toolName: AiToolName;
    message: string;
    sessionId: string;
    messages: AiMessage[];
  }) => void;
  onUpdateSessionMessages: (sessionId: string, messages: AiMessage[]) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useAtlasToolExecution({
  activeSession,
  currentUser,
  colonies,
  channels,
  onOpenApps,
  onLaunchAntApp,
  onLaunchStandalone,
  onSendMessageToChannel,
  onSendDirectMessage,
  onSearchMeetingNotes,
  onGetMeetingNote,
  folderOrganizer,
  folderCandidates,
  onToolResult,
  onUpdateSessionMessages,
  t,
}: UseAtlasToolExecutionOptions) {
  const updateToolCallStatus = (
    messageId: string,
    toolCallId: string,
    status: 'executed' | 'cancelled',
    result?: any,
  ): AiMessage[] | null => {
    if (!activeSession) return null;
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
    return updated;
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
        toast.success(t('Halaman Aplikasi dibuka!'));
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
              : args.appId === 'platform' || args.appId === 'anticeil-platform' || args.appId === 'flow'
                  ? 'anticeil-flow'
                  : args.appId === 'youtube'
                    ? 'watch-together'
                    : args.appId;

      if (onLaunchStandalone) {
        const appName = args.appName || normalizedAppId;
        onLaunchStandalone(normalizedAppId);
        toast.success(t('Aplikasi {{appName}} dibuka dalam mode standalone!', { appName }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Aplikasi {{appName}} berhasil dibuka dalam mode standalone.', { appName }),
        });
      } else if (onLaunchAntApp) {
        const appName = args.appName || normalizedAppId;
        onLaunchAntApp(normalizedAppId, false);
        toast.success(t('Aplikasi {{appName}} diluncurkan!', { appName }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Aplikasi {{appName}} berhasil dibuka di workspace.', { appName }),
        });
      }
    } else if (toolCall.function.name === 'send_colony_channel_message') {
      const args = toolCall.parsedArgs as SendColonyChannelMessageArgs;
      const wantedColony = args.colonyName.trim().toLowerCase();
      const targetColony =
        colonies.find((c) => c.name.toLowerCase() === wantedColony) ||
        colonies.find(
          (c) =>
            c.name.toLowerCase().includes(wantedColony) ||
            wantedColony.includes(c.name.toLowerCase()),
        );

      if (!targetColony) {
        toast.error(t('Colony "{{colony}}" tidak ditemukan.', { colony: args.colonyName }));
        return;
      }

      let colonyChannels = channels.filter((ch) => ch.colonyId === targetColony.id);
      if (colonyChannels.length === 0) {
        try {
          colonyChannels = await channelsApi.getChannels(targetColony.id);
        } catch {
          colonyChannels = [];
        }
      }

      const wantedChannel = args.channelName.replace(/^#/, '').trim().toLowerCase();
      const textChannels = colonyChannels.filter(
        (ch) => !ch.type || ch.type === 'text' || ch.type === 'announcement' || ch.type === 'forum',
      );
      const searchPool = textChannels.length > 0 ? textChannels : colonyChannels;
      const targetChannel =
        searchPool.find((ch) => ch.name.toLowerCase() === wantedChannel) ||
        searchPool.find(
          (ch) =>
            ch.name.toLowerCase().includes(wantedChannel) ||
            wantedChannel.includes(ch.name.toLowerCase()),
        );

      if (!targetChannel?.id) {
        toast.error(
          t('Saluran #{{channel}} tidak ditemukan di colony {{colony}}.', {
            channel: args.channelName.replace(/^#/, ''),
            colony: targetColony.name,
          }),
        );
        return;
      }

      if (!onSendMessageToChannel) {
        toast.error(t('Pengirim pesan ke saluran belum tersedia.'));
        return;
      }

      try {
        await onSendMessageToChannel(targetChannel.id, args.content);
        toast.success(t('Pesan berhasil dikirim ke #{{channel}}!', { channel: targetChannel.name }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Terkirim ke #{{channel}} di {{colony}}.', {
            channel: targetChannel.name,
            colony: targetColony.name,
          }),
          targetId: targetChannel.id,
        });
      } catch {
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
    } else if (toolCall.function.name === 'search_meeting_notes') {
      const args = toSearchMeetingNotesArgs(toolCall.parsedArgs);
      const results = onSearchMeetingNotes ? onSearchMeetingNotes(args) : [];
      const message =
        results.length === 0
          ? t('Tidak ada catatan meeting yang cocok dengan "{{query}}".', { query: args.query })
          : results
              .map((hit, index) => `${index + 1}. ${hit.title} (${hit.createdAt})\n${hit.summary}`)
              .join('\n\n');
      const messages = updateToolCallStatus(messageId, toolCall.id, 'executed', {
        success: results.length > 0,
        message,
        targetId: results[0]?.id,
      });
      if (messages) {
        onToolResult?.({ toolName: toolCall.function.name, message, sessionId: activeSession.id, messages });
      }
    } else if (toolCall.function.name === 'get_meeting_note') {
      const args = toGetMeetingNoteArgs(toolCall.parsedArgs);
      const note = onGetMeetingNote ? onGetMeetingNote(args) : null;
      const message = note ? `${note.title}\n\n${note.content}` : t('Catatan meeting tidak ditemukan.');
      const messages = updateToolCallStatus(messageId, toolCall.id, 'executed', {
        success: Boolean(note),
        message,
        targetId: args.meetingId,
      });
      if (messages) {
        onToolResult?.({ toolName: toolCall.function.name, message, sessionId: activeSession.id, messages });
      }
    } else if (toolCall.function.name === 'organize_folders') {
      if (!folderOrganizer) return;
      const args = toOrganizeFoldersArgs(toolCall.parsedArgs);
      const plan = folderOrganizer.resolvePlan(args.folders, folderCandidates || []);
      const message =
        plan.folders.length === 0
          ? t('Tidak ada chat yang cocok untuk dimasukkan ke folder.')
          : t('Rencana folder siap: {{count}} folder.', { count: plan.folders.length });
      updateToolCallStatus(messageId, toolCall.id, 'executed', {
        success: plan.folders.length > 0,
        message,
        folderPlan: {
          folders: plan.folders,
          unresolved: plan.unresolved,
          summary: args.summary,
        },
      });
    }
  };

  const applyFolderPlan = async (messageId: string, toolCall: AiToolCall) => {
    const folderPlan = toolCall.result?.folderPlan;
    if (!folderOrganizer || !folderPlan || folderPlan.appliedAt || folderPlan.undoneAt) return;

    const undo = await folderOrganizer.applyPlan({
      folders: folderPlan.folders,
      unresolved: folderPlan.unresolved,
    });

    updateToolCallStatus(messageId, toolCall.id, 'executed', {
      success: true,
      message: t('{{count}} folder diterapkan.', { count: folderPlan.folders.length }),
      folderPlan: { ...folderPlan, appliedAt: new Date().toISOString(), undo },
    });
  };

  const undoFolderPlan = async (messageId: string, toolCall: AiToolCall) => {
    const folderPlan = toolCall.result?.folderPlan;
    if (!folderOrganizer || !folderPlan?.undo || !folderPlan.appliedAt || folderPlan.undoneAt) return;

    const failed = await folderOrganizer.undoPlan(folderPlan.undo);

    updateToolCallStatus(messageId, toolCall.id, 'executed', {
      success: failed === 0,
      message:
        failed === 0
          ? t('Perubahan folder diurungkan.')
          : t('Sebagian folder gagal diurungkan.'),
      folderPlan: { ...folderPlan, undoneAt: new Date().toISOString() },
    });
  };

  return { handleExecuteTool, updateToolCallStatus, applyFolderPlan, undoFolderPlan };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toCalendarActionArgs(value: unknown): CalendarActionArgs {
  const record = isRecord(value) ? value : {};

  const action =
    record.action === 'search_events' ||
    record.action === 'get_event' ||
    record.action === 'create_event'
      ? record.action
      : 'list_events';

  const range =
    record.range === 'today' || record.range === 'week' || record.range === 'month'
      ? record.range
      : undefined;

  return {
    action,
    query: typeof record.query === 'string' ? record.query : undefined,
    range,
    timeMin: typeof record.timeMin === 'string' ? record.timeMin : undefined,
    timeMax: typeof record.timeMax === 'string' ? record.timeMax : undefined,
    maxResults:
      typeof record.maxResults === 'number' && Number.isFinite(record.maxResults)
        ? record.maxResults
        : undefined,
    eventId: typeof record.eventId === 'string' ? record.eventId : undefined,
    calendarId: typeof record.calendarId === 'string' ? record.calendarId : undefined,
    summary: typeof record.summary === 'string' ? record.summary : undefined,
    start: typeof record.start === 'string' ? record.start : undefined,
    end: typeof record.end === 'string' ? record.end : undefined,
    description: typeof record.description === 'string' ? record.description : undefined,
    location: typeof record.location === 'string' ? record.location : undefined,
    attendees: Array.isArray(record.attendees)
      ? record.attendees.filter((item): item is string => typeof item === 'string')
      : undefined,
    createMeet: record.createMeet === true ? true : undefined,
  };
}

function formatCalendarResult(action: string, data: unknown): string {
  if ((action === 'get_event' || action === 'create_event') && isRecord(data)) {
    const summary = typeof data.summary === 'string' ? data.summary : '';
    const start = typeof data.start === 'string' ? data.start : '';
    const location = typeof data.location === 'string' && data.location ? ` • ${data.location}` : '';
    const meetingLink =
      typeof data.meetingLink === 'string' && data.meetingLink ? ` • ${data.meetingLink}` : '';
    return `${summary} • ${start}${location}${meetingLink}`.trim();
  }

  if (Array.isArray(data)) {
    if (data.length === 0) return 'Tidak ada event pada rentang ini.';

    return data
      .slice(0, 10)
      .map((item, index) => {
        const event = isRecord(item) ? item : {};
        const summary = typeof event.summary === 'string' ? event.summary : '(tanpa judul)';
        const start = typeof event.start === 'string' ? event.start : '';
        const location =
          typeof event.location === 'string' && event.location ? ` • ${event.location}` : '';
        const meetingLink =
          typeof event.meetingLink === 'string' && event.meetingLink
            ? ` • ${event.meetingLink}`
            : '';
        return `${index + 1}. ${summary} • ${start}${location}${meetingLink}`;
      })
      .join('\n');
  }

  return JSON.stringify(data, null, 2).slice(0, 800);
}

function toNotionActionArgs(value: unknown): NotionActionArgs {
  const record = isRecord(value) ? value : {};

  const action =
    record.action === 'get_page' ||
    record.action === 'create_page' ||
    record.action === 'append_content' ||
    record.action === 'update_title' ||
    record.action === 'list_comments'
      ? record.action
      : 'search';

  return {
    action,
    query: typeof record.query === 'string' ? record.query : undefined,
    pageId: typeof record.pageId === 'string' ? record.pageId : undefined,
    parentPageId: typeof record.parentPageId === 'string' ? record.parentPageId : undefined,
    title: typeof record.title === 'string' ? record.title : undefined,
    content: typeof record.content === 'string' ? record.content : undefined,
  };
}

function formatNotionResult(action: string, data: unknown): string {
  if (action === 'search' && Array.isArray(data)) {
    if (data.length === 0) return 'Tidak ada halaman Notion yang cocok.';

    return data
      .slice(0, 8)
      .map((item, index) => {
        const page = isRecord(item) ? item : {};
        const title = typeof page.title === 'string' ? page.title : 'Untitled';
        const id = typeof page.id === 'string' ? page.id : '';
        return `${index + 1}. ${title} (${id})`;
      })
      .join('\n');
  }

  if (action === 'get_page' && isRecord(data)) {
    const title = typeof data.title === 'string' ? data.title : 'Notion';
    const content = typeof data.content === 'string' ? data.content.slice(0, 800) : '';
    return `${title}\n\n${content}`.trim();
  }

  if (action === 'list_comments' && Array.isArray(data)) {
    if (data.length === 0) return 'Tidak ada komentar.';

    return data
      .slice(0, 8)
      .map((item, index) => {
        const comment = isRecord(item) ? item : {};
        const text = typeof comment.text === 'string' ? comment.text : '';
        return `${index + 1}. ${text}`;
      })
      .join('\n');
  }

  return JSON.stringify(data, null, 2).slice(0, 800);
}

function toSearchMeetingNotesArgs(value: unknown): SearchMeetingNotesArgs {
  const record = isRecord(value) ? value : {};
  return {
    query: typeof record.query === 'string' ? record.query : '',
    limit: typeof record.limit === 'number' && Number.isFinite(record.limit) ? record.limit : undefined,
  };
}

function toGetMeetingNoteArgs(value: unknown): GetMeetingNoteArgs {
  const record = isRecord(value) ? value : {};
  return {
    meetingId: typeof record.meetingId === 'string' ? record.meetingId : '',
    includeTranscript: record.includeTranscript === true,
  };
}

function toOrganizeFoldersArgs(value: unknown): OrganizeFoldersArgs {
  const record = isRecord(value) ? value : {};
  const folders = Array.isArray(record.folders)
    ? record.folders
        .filter(isRecord)
        .map((folder) => ({
          name: typeof folder.name === 'string' ? folder.name : '',
          items: Array.isArray(folder.items)
            ? folder.items.filter((item): item is string => typeof item === 'string')
            : [],
        }))
        .filter((folder) => folder.name !== '' && folder.items.length > 0)
    : [];
  return {
    folders,
    summary: typeof record.summary === 'string' ? record.summary : undefined,
  };
}
