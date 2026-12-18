export type AiToolName =
  | 'launch_application'
  | 'send_direct_message'
  | 'send_colony_channel_message'
  | 'github_mcp_action'
  | 'calendar_action'
  | 'notion_action'
  | 'youtube_action'
  | 'gmail_action'
  | 'drive_action'
  | 'sheets_action'
  | 'docs_action'
  | 'slides_action'
  | 'search_meeting_notes'
  | 'get_meeting_note'
  | 'organize_folders';

export interface LaunchAppArgs {
  appId: string;
  appName?: string;
  mode?: 'standalone' | 'channel' | 'navigation';
  colonyName?: string;
  channelName?: string;
}

export interface SendDirectMessageArgs {
  recipient: string;
  content: string;
}

export interface SendColonyChannelMessageArgs {
  colonyName: string;
  channelName: string;
  content: string;
}

export interface GithubMcpArgs {
  action: string;
  owner?: string;
  repo?: string;
  path?: string;
  query?: string;
  title?: string;
  body?: string;
  [key: string]: any;
}

export interface SearchMeetingNotesArgs {
  query: string;
  limit?: number;
}

export interface CalendarActionArgs {
  action: 'list_events' | 'search_events' | 'get_event' | 'create_event';
  query?: string;
  range?: 'today' | 'week' | 'month';
  timeMin?: string;
  timeMax?: string;
  maxResults?: number;
  eventId?: string;
  calendarId?: string;
  summary?: string;
  start?: string;
  end?: string;
  description?: string;
  location?: string;
  attendees?: string[];
  createMeet?: boolean;
}

export interface GetMeetingNoteArgs {
  meetingId: string;
  includeTranscript?: boolean;
}

export interface OrganizeFolderInput {
  name: string;
  items: string[];
}

export interface OrganizeFoldersArgs {
  folders: OrganizeFolderInput[];
  summary?: string;
}

export interface FolderPlanItem {
  id: string;
  name: string;
  kind: 'friend' | 'groupDm' | 'colony';
}

export interface FolderPlanFolder {
  name: string;
  isNew: boolean;
  listId?: string;
  items: FolderPlanItem[];
  addItemIds: string[];
  alreadyItemIds: string[];
  nextItemIds: string[];
  previousItemIds?: string[];
}

export interface FolderPlan {
  folders: FolderPlanFolder[];
  unresolved: string[];
}

export interface FolderPlanUndo {
  createdListIds: string[];
  updatedLists?: Array<{ listId: string; itemIds: string[] }>;
  addedItems?: Array<{ listId: string; itemId: string }>;
}

export interface FolderPlanSnapshot extends FolderPlan {
  summary?: string;
  appliedAt?: string;
  undoneAt?: string;
  undo?: FolderPlanUndo;
}

export interface MeetingNoteSearchHit {
  id: string;
  title: string;
  summary: string;
  createdAt: string;
}

export interface MeetingNoteContent {
  title: string;
  content: string;
}

export interface NotionActionArgs {
  action: 'search' | 'get_page' | 'create_page' | 'append_content' | 'update_title' | 'list_comments';
  query?: string;
  pageId?: string;
  parentPageId?: string;
  title?: string;
  content?: string;
}

export interface YouTubeActionArgs {
  action: 'channel_info' | 'list_videos' | 'video_stats' | 'search_videos' | 'list_comments';
  query?: string;
  videoIds?: string;
  videoId?: string;
  maxResults?: number;
}

export interface GmailActionArgs {
  action: 'list_messages' | 'get_message' | 'list_labels';
  query?: string;
  messageId?: string;
  maxResults?: number;
}

export interface DriveActionArgs {
  action: 'list_files' | 'search_files' | 'get_file' | 'read_file';
  query?: string;
  fileId?: string;
  maxResults?: number;
}

export interface SheetsActionArgs {
  action: 'get_spreadsheet' | 'read_range' | 'write_range' | 'append_rows' | 'create_spreadsheet';
  spreadsheetId?: string;
  range?: string;
  values?: Array<Array<string | number>>;
  title?: string;
}

export interface DocsActionArgs {
  action: 'get_document' | 'create_document' | 'append_text' | 'replace_text';
  documentId?: string;
  title?: string;
  text?: string;
  find?: string;
  replace?: string;
}

export interface SlidesActionArgs {
  action: 'get_presentation' | 'create_presentation' | 'add_slide';
  presentationId?: string;
  title?: string;
  body?: string;
}

export interface McpToolArgs {
  [key: string]: unknown;
}

export type AiToolArgs =
  | LaunchAppArgs
  | SendDirectMessageArgs
  | SendColonyChannelMessageArgs
  | GithubMcpArgs
  | CalendarActionArgs
  | NotionActionArgs
  | YouTubeActionArgs
  | GmailActionArgs
  | DriveActionArgs
  | SheetsActionArgs
  | DocsActionArgs
  | SlidesActionArgs
  | SearchMeetingNotesArgs
  | GetMeetingNoteArgs
  | OrganizeFoldersArgs
  | McpToolArgs;

export interface AiToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string; // JSON string
  };
  parsedArgs?: AiToolArgs;
  status: 'pending' | 'executed' | 'cancelled';
  result?: {
    success: boolean;
    message: string;
    targetId?: string;
    folderPlan?: FolderPlanSnapshot;
  };
}

export type AiModelInputModality = 'text' | 'image';

export interface AiMessageAttachment {
  type: 'image' | 'audio';
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  toolCalls?: AiToolCall[];
  artifacts?: AiArtifact[];
  attachments?: AiMessageAttachment[];
}

export type AiArtifactType =
  | 'text/html'
  | 'image/svg+xml'
  | 'application/vnd.ant.markdown'
  | 'application/vnd.ant.code'
  | 'application/vnd.ant.mermaid'
  | 'application/vnd.ant.react';

export interface AiArtifact {
  id: string;
  identifier: string;
  type: AiArtifactType | string;
  title: string;
  language?: string;
  content: string;
  createdAt?: string;
}

export interface AiSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  isPinned?: boolean;
  projectId?: string | null;
  messages: AiMessage[];
}

export type AiProviderId =
  | 'groq'
  | 'gemini'
  | 'claude'
  | 'openai'
  | 'openrouter'
  | 'grok'
  | 'deepseek'
  | 'kimi'
  | 'zai'
  | 'mistral'
  | 'qwen'
  | 'minimax'
  | 'perplexity'
  | 'together'
  | 'fireworks'
  | 'cerebras'
  | 'sambanova'
  | 'nvidia'
  | 'cohere'
  | 'github'
  | 'huggingface'
  | 'ollama'
  | 'lmstudio'
  | 'openai_compatible'
  | 'anthropic_compatible';

export interface AiModelOption {
  id: string;
  name: string;
  desc: string;
  provider?: AiProviderId;
  inputModalities?: AiModelInputModality[];
}

export interface AiEngineConfig {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
  temperature: number;
}

export type AiEffortLevel = 'low' | 'high' | 'max';

export interface AiEffortOption {
  id: AiEffortLevel;
  name: string;
  desc: string;
  instruction: string;
}

export interface AiSystemContext {
  colonies: Array<{ id: string; name: string }>;
  channels: Array<{ id: string; name: string; colonyId?: string; type?: string }>;
  friends: Array<{ id: string; name: string; username?: string }>;
  apps: Array<{ id: string; name: string; description?: string }>;
  currentUser?: { id: string; name?: string; username?: string; email?: string };
  activeProject?: { id: string; name: string; description?: string } | null;
  activeSkills?: string[];
  enabledSkills?: string[];
  connectedApps?: string[];
  groupDms?: Array<{ id: string; name: string; memberCount?: number }>;
  lists?: Array<{ id: string; name: string; itemIds: string[] }>;
  memories?: AtlasMemoryPromptItem[];
  mcpTools?: AtlasMcpToolDefinition[];
  mcpToolMap?: Record<string, AtlasMcpToolTarget>;
  effort?: AiEffortLevel;
}

export interface AtlasMcpToolTarget {
  serverId: string;
  serverName: string;
  toolName: string;
}

export interface AtlasMcpToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface AtlasMemoryPromptItem {
  id: string;
  content: string;
  pinned?: boolean;
}

export interface AtlasMemory {
  id: string;
  content: string;
  source: 'manual' | 'auto';
  pinned: boolean;
  tokens: number;
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string | null;
}

export interface AtlasMemoryUsage {
  count: number;
  tokens: number;
  maxItems: number;
  maxTokens: number;
}

export interface AtlasSchedule {
  id: string;
  title: string;
  prompt: string;
  modelId: string;
  intervalMinutes: number;
  status: 'active' | 'paused';
  nextRunAt?: string | null;
  lastRunAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AtlasScheduleRun {
  id: string;
  scheduleId: string;
  title: string;
  status: 'success' | 'error' | 'skipped';
  output?: string | null;
  error?: string | null;
  createdAt: string;
}

export interface AtlasScheduleUsage {
  activeCount: number;
  maxItems: number;
  runsToday: number;
  maxRunsPerDay: number;
  minIntervalMinutes: number;
}

export interface AtlasProject {
  id: string;
  name: string;
  description?: string;
}
