import type {
  CalendarActionArgs,
  DocsActionArgs,
  DriveActionArgs,
  GetMeetingNoteArgs,
  GmailActionArgs,
  NotionActionArgs,
  OrganizeFoldersArgs,
  SearchMeetingNotesArgs,
  SheetsActionArgs,
  SlidesActionArgs,
  YouTubeActionArgs,
} from '@/shared/contracts/atlas-agent/index';


export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function toCalendarActionArgs(value: unknown): CalendarActionArgs {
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

export function formatCalendarResult(action: string, data: unknown): string {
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

export function toNotionActionArgs(value: unknown): NotionActionArgs {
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

export function formatNotionResult(action: string, data: unknown): string {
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

export function toYouTubeActionArgs(value: unknown): YouTubeActionArgs {
  const record = isRecord(value) ? value : {};

  const action =
    record.action === 'list_videos' ||
    record.action === 'video_stats' ||
    record.action === 'search_videos' ||
    record.action === 'list_comments'
      ? record.action
      : 'channel_info';

  return {
    action,
    query: typeof record.query === 'string' ? record.query : undefined,
    videoIds: typeof record.videoIds === 'string' ? record.videoIds : undefined,
    videoId: typeof record.videoId === 'string' ? record.videoId : undefined,
    maxResults:
      typeof record.maxResults === 'number' && Number.isFinite(record.maxResults)
        ? record.maxResults
        : undefined,
  };
}

export function formatYouTubeResult(action: string, data: unknown): string {
  if (action === 'channel_info' && isRecord(data)) {
    const title = typeof data.title === 'string' ? data.title : 'YouTube';
    const subscribers = data.subscribers ?? 0;
    const videos = data.videos ?? 0;
    const views = data.views ?? 0;
    return `${title} • ${subscribers} subscriber • ${videos} video • ${views} view`;
  }

  if (Array.isArray(data)) {
    if (data.length === 0) return 'Tidak ada hasil YouTube.';

    return data
      .slice(0, 8)
      .map((item, index) => {
        const row = isRecord(item) ? item : {};
        const title = typeof row.title === 'string' ? row.title : '(tanpa judul)';
        const id = typeof row.videoId === 'string' ? row.videoId : '';
        const extra =
          typeof row.views === 'string'
            ? ` • ${row.views} view`
            : typeof row.author === 'string'
              ? ` • ${row.author}`
              : '';
        return `${index + 1}. ${title}${id ? ` (${id})` : ''}${extra}`;
      })
      .join('\n');
  }

  return JSON.stringify(data, null, 2).slice(0, 800);
}

export function toGmailActionArgs(value: unknown): GmailActionArgs {
  const record = isRecord(value) ? value : {};

  const action =
    record.action === 'get_message' || record.action === 'list_labels'
      ? record.action
      : 'list_messages';

  return {
    action,
    query: typeof record.query === 'string' ? record.query : undefined,
    messageId: typeof record.messageId === 'string' ? record.messageId : undefined,
    maxResults:
      typeof record.maxResults === 'number' && Number.isFinite(record.maxResults)
        ? record.maxResults
        : undefined,
  };
}

export function toDriveActionArgs(value: unknown): DriveActionArgs {
  const record = isRecord(value) ? value : {};

  const action =
    record.action === 'search_files' ||
    record.action === 'get_file' ||
    record.action === 'read_file'
      ? record.action
      : 'list_files';

  return {
    action,
    query: typeof record.query === 'string' ? record.query : undefined,
    fileId: typeof record.fileId === 'string' ? record.fileId : undefined,
    maxResults:
      typeof record.maxResults === 'number' && Number.isFinite(record.maxResults)
        ? record.maxResults
        : undefined,
  };
}

export function formatGmailResult(action: string, data: unknown): string {
  if (action === 'get_message' && isRecord(data)) {
    const subject = typeof data.subject === 'string' ? data.subject : '(tanpa subjek)';
    const from = typeof data.from === 'string' ? data.from : '';
    const body = typeof data.body === 'string' ? data.body.slice(0, 800) : '';
    return `${subject}${from ? ` • ${from}` : ''}\n\n${body}`.trim();
  }

  if (Array.isArray(data)) {
    if (data.length === 0) return 'Tidak ada hasil Gmail.';

    return data
      .slice(0, 10)
      .map((item, index) => {
        const row = isRecord(item) ? item : {};
        const id = typeof row.id === 'string' ? row.id : '';
        const label = typeof row.name === 'string' ? row.name : id;
        return `${index + 1}. ${label}`;
      })
      .join('\n');
  }

  return JSON.stringify(data, null, 2).slice(0, 800);
}

export function formatDriveResult(action: string, data: unknown): string {
  if (action === 'read_file' && isRecord(data)) {
    const name = typeof data.name === 'string' ? data.name : 'File';
    const content = typeof data.content === 'string' ? data.content.slice(0, 800) : '';
    return `${name}\n\n${content}`.trim();
  }

  if (Array.isArray(data)) {
    if (data.length === 0) return 'Tidak ada file Drive.';

    return data
      .slice(0, 10)
      .map((item, index) => {
        const row = isRecord(item) ? item : {};
        const name = typeof row.name === 'string' ? row.name : '(tanpa nama)';
        const mime = typeof row.mimeType === 'string' ? row.mimeType : '';
        return `${index + 1}. ${name}${mime ? ` (${mime})` : ''}`;
      })
      .join('\n');
  }

  if (isRecord(data)) {
    const name = typeof data.name === 'string' ? data.name : '';
    return `${name} ${data.id ?? ''}`.trim() || JSON.stringify(data, null, 2).slice(0, 800);
  }

  return JSON.stringify(data, null, 2).slice(0, 800);
}

export function toSheetsActionArgs(value: unknown): SheetsActionArgs {
  const record = isRecord(value) ? value : {};

  const action =
    record.action === 'get_spreadsheet' ||
    record.action === 'write_range' ||
    record.action === 'append_rows' ||
    record.action === 'create_spreadsheet'
      ? record.action
      : 'read_range';

  return {
    action,
    spreadsheetId: typeof record.spreadsheetId === 'string' ? record.spreadsheetId : undefined,
    range: typeof record.range === 'string' ? record.range : undefined,
    values: toSheetValues(record.values),
    title: typeof record.title === 'string' ? record.title : undefined,
  };
}

export function toSheetValues(value: unknown): Array<Array<string | number>> | undefined {
  if (!Array.isArray(value)) return undefined;

  const rows = value
    .filter((row): row is unknown[] => Array.isArray(row))
    .map((row) =>
      row.filter((cell): cell is string | number => typeof cell === 'string' || typeof cell === 'number'),
    )
    .filter((row) => row.length > 0);

  return rows.length > 0 ? rows : undefined;
}

export function formatSheetsResult(action: string, data: unknown): string {
  if (action === 'read_range' && isRecord(data) && Array.isArray(data.values)) {
    const rows = data.values;
    if (rows.length === 0) return `Range ${data.range ?? ''} kosong.`;
    return rows
      .slice(0, 20)
      .map((row) => (Array.isArray(row) ? row.join(' | ') : String(row)))
      .join('\n');
  }

  if (action === 'get_spreadsheet' && isRecord(data)) {
    const title = typeof data.title === 'string' ? data.title : 'Spreadsheet';
    const sheets = Array.isArray(data.sheets)
      ? data.sheets
          .map((sheet) => (isRecord(sheet) && typeof sheet.title === 'string' ? sheet.title : ''))
          .filter(Boolean)
          .join(', ')
      : '';
    return `${title}${sheets ? ` • ${sheets}` : ''}`;
  }

  if (isRecord(data)) {
    const parts = [
      typeof data.updatedRange === 'string' ? data.updatedRange : '',
      data.updatedRows != null ? `${data.updatedRows} baris` : '',
      data.updatedCells != null ? `${data.updatedCells} sel` : '',
      typeof data.title === 'string' ? data.title : '',
      typeof data.url === 'string' ? data.url : '',
      typeof data.spreadsheetId === 'string' ? data.spreadsheetId : '',
    ].filter(Boolean);

    if (parts.length > 0) return parts.join(' • ');
  }

  return JSON.stringify(data, null, 2).slice(0, 800);
}

export function toDocsActionArgs(value: unknown): DocsActionArgs {
  const record = isRecord(value) ? value : {};

  const action =
    record.action === 'create_document' ||
    record.action === 'append_text' ||
    record.action === 'replace_text'
      ? record.action
      : 'get_document';

  return {
    action,
    documentId: typeof record.documentId === 'string' ? record.documentId : undefined,
    title: typeof record.title === 'string' ? record.title : undefined,
    text: typeof record.text === 'string' ? record.text : undefined,
    find: typeof record.find === 'string' ? record.find : undefined,
    replace: typeof record.replace === 'string' ? record.replace : undefined,
  };
}

export function toSlidesActionArgs(value: unknown): SlidesActionArgs {
  const record = isRecord(value) ? value : {};

  const action =
    record.action === 'create_presentation' || record.action === 'add_slide'
      ? record.action
      : 'get_presentation';

  return {
    action,
    presentationId: typeof record.presentationId === 'string' ? record.presentationId : undefined,
    title: typeof record.title === 'string' ? record.title : undefined,
    body: typeof record.body === 'string' ? record.body : undefined,
  };
}

export function formatDocsResult(action: string, data: unknown): string {
  if (!isRecord(data)) return JSON.stringify(data, null, 2).slice(0, 800);

  if (action === 'get_document') {
    const title = typeof data.title === 'string' ? data.title : 'Dokumen';
    const content = typeof data.content === 'string' ? data.content.slice(0, 1000) : '';
    return `${title}\n\n${content}`.trim();
  }

  const parts = [
    typeof data.title === 'string' ? data.title : '',
    typeof data.documentId === 'string' ? data.documentId : '',
    data.appendedChars != null ? `${data.appendedChars} karakter ditambahkan` : '',
    data.occurrencesChanged != null ? `${data.occurrencesChanged} kemunculan diganti` : '',
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(' • ') : JSON.stringify(data, null, 2).slice(0, 800);
}

export function formatSlidesResult(action: string, data: unknown): string {
  if (!isRecord(data)) return JSON.stringify(data, null, 2).slice(0, 800);

  if (action === 'get_presentation') {
    const title = typeof data.title === 'string' ? data.title : 'Presentasi';

    const slides = Array.isArray(data.slides)
      ? data.slides
          .map((slide, index) => {
            const text = isRecord(slide) && typeof slide.text === 'string' ? slide.text : '';
            return `${index + 1}. ${text}`.trim();
          })
          .join('\n')
      : '';

    return `${title} (${data.slideCount ?? 0} slide)\n${slides}`.trim();
  }

  const parts = [
    typeof data.title === 'string' ? data.title : '',
    typeof data.presentationId === 'string' ? data.presentationId : '',
    typeof data.slideId === 'string' ? `slide ${data.slideId}` : '',
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(' • ') : JSON.stringify(data, null, 2).slice(0, 800);
}

export function toSearchMeetingNotesArgs(value: unknown): SearchMeetingNotesArgs {
  const record = isRecord(value) ? value : {};
  return {
    query: typeof record.query === 'string' ? record.query : '',
    limit: typeof record.limit === 'number' && Number.isFinite(record.limit) ? record.limit : undefined,
  };
}

export function toGetMeetingNoteArgs(value: unknown): GetMeetingNoteArgs {
  const record = isRecord(value) ? value : {};
  return {
    meetingId: typeof record.meetingId === 'string' ? record.meetingId : '',
    includeTranscript: record.includeTranscript === true,
  };
}

export function toOrganizeFoldersArgs(value: unknown): OrganizeFoldersArgs {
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
