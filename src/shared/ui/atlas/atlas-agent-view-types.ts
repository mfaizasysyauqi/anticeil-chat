import type {
  AiMessage,
  AiSession,
  GetMeetingNoteArgs,
  MeetingNoteContent,
  MeetingNoteSearchHit,
  SearchMeetingNotesArgs,
} from '@/shared/contracts/atlas-agent/index';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';

export interface AtlasAgentViewProps {
  sessions?: AiSession[];
  activeSessionId?: string | null;
  onCreateNewSession?: (title?: string) => Promise<AiSession | null> | AiSession | null;
  onUpdateSessionMessages?: (sessionId: string, messages: AiMessage[]) => void;
  onClearSessionMessages?: (sessionId: string) => void;
  onDeleteSession?: (sessionId: string) => void;
  onRenameSession?: (sessionId: string, newTitle: string) => void | Promise<void>;
  onTogglePinSession?: (sessionId: string) => void | Promise<void>;
  colonies: any[];
  channels: any[];
  members: any[];
  friends: any;
  dmChannels?: any[];
  currentUser?: any;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  onLaunchActivity?: (appId: string, fromChat?: boolean, channelId?: string, colonyId?: string) => void;
  onLaunchStandalone?: (appId: string) => void;
  onOpenApps?: () => void;
  onSendMessageToChannel?: (channelId: string, content: string) => Promise<any> | any;
  onSendDirectMessage?: (recipientIdOrName: string, content: string) => Promise<any> | any;
  onNavigateToChannel?: (colonyId: string, channelId: string) => void;
  onNavigateToDM?: (memberId: string) => void;
  onOpenMeetingNotes?: () => void;
  onSearchMeetingNotes?: (args: SearchMeetingNotesArgs) => MeetingNoteSearchHit[];
  onGetMeetingNote?: (args: GetMeetingNoteArgs) => MeetingNoteContent | null;
  addonsSection?: AtlasAddonsSection | null;
  onOpenAddons?: (section: AtlasAddonsSection) => void;
  onCloseAddons?: () => void;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}
