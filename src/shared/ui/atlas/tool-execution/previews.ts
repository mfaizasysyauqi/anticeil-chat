import type { OrganizeFoldersArgs } from '@/shared/contracts/atlas-agent/index';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isOrganizeFoldersArgs(value: unknown): value is OrganizeFoldersArgs {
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

export function toCalendarPreview(value: unknown) {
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

export function toNotionPreview(value: unknown) {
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

export function toYouTubePreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'channel_info',
    query: typeof record.query === 'string' ? record.query : '',
    videoIds: typeof record.videoIds === 'string' ? record.videoIds : '',
    videoId: typeof record.videoId === 'string' ? record.videoId : '',
  };
}

export function toGmailPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'list_messages',
    query: typeof record.query === 'string' ? record.query : '',
    messageId: typeof record.messageId === 'string' ? record.messageId : '',
  };
}

export function toDrivePreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'list_files',
    query: typeof record.query === 'string' ? record.query : '',
    fileId: typeof record.fileId === 'string' ? record.fileId : '',
  };
}

export function toSheetsPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'read_range',
    spreadsheetId: typeof record.spreadsheetId === 'string' ? record.spreadsheetId : '',
    range: typeof record.range === 'string' ? record.range : '',
    title: typeof record.title === 'string' ? record.title : '',
    rowCount: Array.isArray(record.values) ? record.values.length : 0,
  };
}

export function toDocsPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'get_document',
    documentId: typeof record.documentId === 'string' ? record.documentId : '',
    title: typeof record.title === 'string' ? record.title : '',
    text: typeof record.text === 'string' ? record.text : '',
  };
}

export function toSlidesPreview(value: unknown) {
  const record = isRecord(value) ? value : {};

  return {
    action: typeof record.action === 'string' ? record.action : 'get_presentation',
    presentationId: typeof record.presentationId === 'string' ? record.presentationId : '',
    title: typeof record.title === 'string' ? record.title : '',
    body: typeof record.body === 'string' ? record.body : '',
  };
}
