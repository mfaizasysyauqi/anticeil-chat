import { categoriesApi } from '@/shared/api/channels/categories-api';
import { channelsApi } from '@/shared/api/channels/channels-api';
import type { ChannelsRepository } from '@/shared/contracts/channels/channels-repository';

export const channelsRepository: ChannelsRepository = {
  getChannels: (colonyId) => channelsApi.getChannels(colonyId),
  createChannel: (payload) => channelsApi.createChannel(payload),
  updateChannel: (id, payload) => channelsApi.updateChannel(id, payload),
  deleteChannel: (id) => channelsApi.deleteChannel(id),
  getChannelPermissions: (channelId) => channelsApi.getChannelPermissions(channelId),
  updateChannelPermission: (channelId, overwrite) =>
    channelsApi.updateChannelPermission(channelId, overwrite),
  deleteChannelPermission: (channelId, targetId) =>
    channelsApi.deleteChannelPermission(channelId, targetId),
  markChannelRead: (channelId, userId) => channelsApi.markChannelRead(channelId, userId),
  getChannelNotification: (channelId) => channelsApi.getChannelNotification(channelId),
  updateChannelNotification: (channelId, payload) =>
    channelsApi.updateChannelNotification(channelId, payload),
  getCategories: (colonyId) => categoriesApi.getCategories(colonyId),
  fetchCategoriesRemote: (colonyId) => categoriesApi.fetchCategoriesRemote(colonyId),
  createCategory: (colonyId, name) => categoriesApi.createCategory(colonyId, name),
  updateCategory: (category) => categoriesApi.updateCategory(category),
  deleteCategory: (categoryId, colonyId) => categoriesApi.deleteCategory(categoryId, colonyId),
};



