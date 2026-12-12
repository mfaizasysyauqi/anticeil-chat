import { webhooksDatasource } from '@/shared/api/webhooks/webhooks-datasource';
import { resolveWebhookTargetUrl } from '@/shared/contracts/webhooks/resolve-webhook-target-url';
import type { WebhooksRepository } from '@/shared/contracts/webhooks/webhooks-repository';

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ||
  (typeof window !== 'undefined' ? window.location.origin : '');

export const webhooksRepository: WebhooksRepository = {
  getMyWebhooks: () => webhooksDatasource.getMyWebhooks(),
  getColonyWebhooks: (colonyId) => webhooksDatasource.getColonyWebhooks(colonyId),
  createColonyWebhook: (colonyId, payload) =>
    webhooksDatasource.createColonyWebhook(colonyId, payload),
  updateColonyWebhook: (colonyId, webhookId, payload) =>
    webhooksDatasource.updateColonyWebhook(colonyId, webhookId, payload),
  regenerateWebhookToken: (colonyId, webhookId) =>
    webhooksDatasource.regenerateWebhookToken(colonyId, webhookId),
  deleteColonyWebhook: (colonyId, webhookId) =>
    webhooksDatasource.deleteColonyWebhook(colonyId, webhookId),
  sendWebhookPayload: (webhookUrl, payload) =>
    webhooksDatasource.postWebhookPayload(
      resolveWebhookTargetUrl({ webhookUrl, apiBaseUrl: API_BASE_URL }),
      payload,
    ),
  sendTestWebhook: async (webhookUrl, payload) => {
    const res = await webhooksDatasource.postWebhookPayload(
      resolveWebhookTargetUrl({ webhookUrl, apiBaseUrl: API_BASE_URL }),
      payload,
    );
    return res.ok;
  },
  getAnnouncementChannels: () => webhooksDatasource.getAnnouncementChannels(),
  getFollowedChannels: (colonyId, channelId) =>
    webhooksDatasource.getFollowedChannels(colonyId, channelId),
  followChannel: (payload) => webhooksDatasource.followChannel(payload),
  updateFollowedChannel: (colonyId, followId, payload) =>
    webhooksDatasource.updateFollowedChannel(colonyId, followId, payload),
  testFollowedChannel: (colonyId, followId) =>
    webhooksDatasource.testFollowedChannel(colonyId, followId),
  unfollowChannel: (colonyId, followId) =>
    webhooksDatasource.unfollowChannel(colonyId, followId),
};
