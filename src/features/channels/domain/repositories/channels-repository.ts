import type {
  ChannelPermissionOverwrite,
  ColonyChannel,
  ColonyChannelNotification,
  ColonyChannelType,
} from '@/features/chat/domain/entities/chat-types';
import type { ColonyCategory } from '../entities/channel-category';

export interface CreateChannelInput {
  name: string;
  description: string;
  category: 'CHANNELS' | 'DIRECT MESSAGES';
  colonyId?: string;
  type?: ColonyChannelType;
  isPrivate?: boolean;
  categoryId?: string;
  categoryName?: string;
  isAnnouncement?: boolean;
  defaultAutoArchiveDuration?: number;
  userLimit?: number;
  bitrate?: number;
  permissionOverwrites?: ChannelPermissionOverwrite[];
}

export interface ChannelsRepository {
  getChannels: (colonyId?: string) => Promise<ColonyChannel[]>;
  createChannel: (payload: CreateChannelInput) => Promise<ColonyChannel>;
  updateChannel: (id: string, payload: Partial<ColonyChannel>) => Promise<ColonyChannel>;
  deleteChannel: (id: string) => Promise<{ success: boolean; id: string }>;
  getChannelPermissions: (channelId: string) => Promise<ChannelPermissionOverwrite[]>;
  updateChannelPermission: (
    channelId: string,
    overwrite: ChannelPermissionOverwrite,
  ) => Promise<ChannelPermissionOverwrite>;
  deleteChannelPermission: (channelId: string, targetId: string) => Promise<void>;
  markChannelRead: (channelId: string, userId: string) => Promise<void>;
  getChannelNotification: (channelId: string) => Promise<ColonyChannelNotification>;
  updateChannelNotification: (
    channelId: string,
    payload: Partial<ColonyChannelNotification>,
  ) => Promise<ColonyChannelNotification>;
  getCategories: (colonyId?: string) => ColonyCategory[];
  fetchCategoriesRemote: (colonyId: string) => Promise<ColonyCategory[]>;
  createCategory: (colonyId: string, name: string) => ColonyCategory;
  updateCategory: (category: ColonyCategory) => void;
  deleteCategory: (categoryId: string, colonyId: string) => void;
}
