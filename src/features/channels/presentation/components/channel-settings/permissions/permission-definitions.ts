export interface PermissionDefinition {
  key: string;
  name: string;
  description: string;
}

export interface PermissionCategory {
  title: string;
  permissions: PermissionDefinition[];
}

export const GENERAL_PERMISSIONS: PermissionDefinition[] = [
  {
    key: 'VIEW_CHANNEL',
    name: 'View Channel',
    description: 'Allows members to view this channel by default. Disabling this for @everyone will make this channel private.',
  },
  {
    key: 'MANAGE_CHANNELS',
    name: 'Manage Channel',
    description: "Allows members to change this channel's name, description, and text settings. They can also delete the channel.",
  },
  {
    key: 'MANAGE_PERMISSIONS',
    name: 'Manage Permissions',
    description: "Allows members to change this channel's permissions.",
  },
  {
    key: 'MANAGE_WEBHOOKS',
    name: 'Manage Webhooks',
    description: 'Allows members to create, edit, or delete webhooks in this channel, which can post messages from other apps or sites.',
  },
];

export const MEMBERSHIP_PERMISSIONS: PermissionDefinition[] = [
  {
    key: 'CREATE_INSTANT_INVITE',
    name: 'Create Invite',
    description: 'Allows members to invite new people to this colony via a direct invite link to this channel.',
  },
];

export const TEXT_PERMISSIONS: PermissionDefinition[] = [
  {
    key: 'SEND_MESSAGES',
    name: 'Send Messages',
    description: 'Allows members to send messages in this channel.',
  },
  {
    key: 'SEND_MESSAGES_IN_THREADS',
    name: 'Send Messages in Threads',
    description: 'Allow members to send messages in threads under this channel.',
  },
  {
    key: 'CREATE_PUBLIC_THREADS',
    name: 'Create Public Threads',
    description: 'Allow members to create threads that everyone in this channel can view.',
  },
  {
    key: 'CREATE_PRIVATE_THREADS',
    name: 'Create Private Threads',
    description: 'Allow members to create invite only threads in this channel.',
  },
  {
    key: 'EMBED_LINKS',
    name: 'Embed Links',
    description: 'Allows links that members share to show embedded content in this channel.',
  },
  {
    key: 'ATTACH_FILES',
    name: 'Attach Files',
    description: 'Allows members to upload files or media in this channel.',
  },
  {
    key: 'ADD_REACTIONS',
    name: 'Add Reactions',
    description: 'Allows members to add new emoji reactions to a message in this channel. If this permission is disabled, members can still react using any existing reactions on a message.',
  },
  {
    key: 'USE_EXTERNAL_EMOJIS',
    name: 'Use External Emoji',
    description: "Allows members to use emoji from other colonies in this channel, if they're a Discord Nitro member.",
  },
  {
    key: 'USE_EXTERNAL_STICKERS',
    name: 'Use External Stickers',
    description: "Allows members to use stickers from other colonies in this channel, if they're a Discord Nitro member.",
  },
  {
    key: 'MENTION_EVERYONE',
    name: 'Mention @everyone, @here, and All Roles',
    description: 'Allows members to use @everyone or @here (only online members) in this channel. They can also @mention all roles in this channel, even if the role\'s "Allow anyone to mention this role" permission is disabled.',
  },
  {
    key: 'MANAGE_MESSAGES',
    name: 'Manage Messages',
    description: 'Allows members to delete or remove embeds from messages by other members in this channel.',
  },
  {
    key: 'PIN_MESSAGES',
    name: 'Pin Messages',
    description: 'Allows members to pin or unpin any message in this channel.',
  },
  {
    key: 'BYPASS_SLOWMODE',
    name: 'Bypass Slowmode',
    description: 'Allows members to send messages in this channel without being affected by slowmode.',
  },
  {
    key: 'MANAGE_THREADS',
    name: 'Manage Threads',
    description: 'Allows members to rename, delete, close, and turn on slow mode for threads in this channel. They can also view private threads.',
  },
  {
    key: 'READ_MESSAGE_HISTORY',
    name: 'Read Message History',
    description: 'Allows members to read previous messages sent in this channel. If this permission is disabled, members only see messages sent when they are online.',
  },
  {
    key: 'SEND_TTS_MESSAGES',
    name: 'Send Text-to-Speech Messages',
    description: 'Allows members to send text-to-speech messages in this channel by starting a message with /tts. These messages can be heard by anyone focused on this channel.',
  },
  {
    key: 'SEND_VOICE_MESSAGES',
    name: 'Send Voice Messages',
    description: 'Allows members to send voice messages in this channel. Requires the "Attach Files" permission as well.',
  },
  {
    key: 'CREATE_POLLS',
    name: 'Create Polls',
    description: 'Allows members to create polls in this channel.',
  },
];

export const VOICE_PERMISSIONS: PermissionDefinition[] = [
  {
    key: 'CONNECT',
    name: 'Connect',
    description: 'Allows members to join this voice channel and hear others.',
  },
  {
    key: 'SPEAK',
    name: 'Speak',
    description: 'Allows members to speak in this voice channel.',
  },
  {
    key: 'STREAM',
    name: 'Video',
    description: 'Allows members to share their video or screen in this voice channel.',
  },
  {
    key: 'USE_VAD',
    name: 'Use Voice Activity',
    description: 'Allows members to speak without using Push-to-Talk.',
  },
  {
    key: 'PRIORITY_SPEAKER',
    name: 'Priority Speaker',
    description: 'Allows members to be heard more easily in this voice channel when speaking.',
  },
  {
    key: 'MUTE_MEMBERS',
    name: 'Mute Members',
    description: 'Allows members to mute other members in this voice channel.',
  },
  {
    key: 'DEAFEN_MEMBERS',
    name: 'Deafen Members',
    description: 'Allows members to deafen other members in this voice channel.',
  },
  {
    key: 'MOVE_MEMBERS',
    name: 'Move Members',
    description: 'Allows members to move other members between voice channels.',
  },
  {
    key: 'REQUEST_TO_SPEAK',
    name: 'Request to Speak',
    description: 'Allows members to request to speak in this Stage channel.',
  },
];

export const APPS_PERMISSIONS: PermissionDefinition[] = [
  {
    key: 'USE_APPLICATION_COMMANDS',
    name: 'Use Application Commands',
    description: 'Allows members to use commands from applications in this channel, including slash commands and context menu commands.',
  },
  {
    key: 'USE_ACTIVITIES',
    name: 'Use Activities',
    description: 'Allows members to use Activities in this channel.',
  },
  {
    key: 'USE_EXTERNAL_APPS',
    name: 'Use External Apps',
    description: 'Allows apps that members have added to their account to post messages in this channel. When disabled, the messages will be private.',
  },
];
