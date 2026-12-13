export type AiToolName =
  | 'launch_application'
  | 'send_direct_message'
  | 'send_colony_channel_message'
  | 'github_mcp_action'
  | 'search_meeting_notes'
  | 'get_meeting_note';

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

export interface GetMeetingNoteArgs {
  meetingId: string;
  includeTranscript?: boolean;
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

export type AiToolArgs =
  | LaunchAppArgs
  | SendDirectMessageArgs
  | SendColonyChannelMessageArgs
  | GithubMcpArgs
  | SearchMeetingNotesArgs
  | GetMeetingNoteArgs;

export interface AiToolCall {
  id: string;
  type: 'function';
  function: {
    name: AiToolName;
    arguments: string; // JSON string
  };
  parsedArgs?: AiToolArgs;
  status: 'pending' | 'executed' | 'cancelled';
  result?: {
    success: boolean;
    message: string;
    targetId?: string;
  };
}

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  toolCalls?: AiToolCall[];
  artifacts?: AiArtifact[];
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
}

export interface AiEngineConfig {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  baseUrl?: string;
  temperature: number;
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
}

export interface AtlasProject {
  id: string;
  name: string;
  description?: string;
}
