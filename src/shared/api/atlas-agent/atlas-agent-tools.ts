import { launchApplication } from './tools/app-launch-tools';
import { sendDirectMessage, sendColonyChannelMessage } from './tools/message-tools';
import { githubMcpAction, calendarAction, notionAction, youtubeAction, gmailAction, driveAction, sheetsAction, docsAction, slidesAction, chromeBrowserAction } from './tools/integration-tools';
import { searchMeetingNotes, getMeetingNote } from './tools/meeting-tools';
import { organizeFolders } from './tools/folder-tools';

export const ATLAS_AGENT_TOOLS = [
  launchApplication,
  sendDirectMessage,
  sendColonyChannelMessage,
  githubMcpAction,
  calendarAction,
  notionAction,
  youtubeAction,
  gmailAction,
  driveAction,
  sheetsAction,
  docsAction,
  slidesAction,
  chromeBrowserAction,
  searchMeetingNotes,
  getMeetingNote,
  organizeFolders,
];
