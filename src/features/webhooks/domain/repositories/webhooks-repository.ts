import type {
  AnnouncementChannelOption,
  ColonyWebhook,
  CreateWebhookInput,
  FollowChannelInput,
  FollowChannelTestResult,
  FollowedChannelItem,
  UpdateFollowedChannelInput,
  WebhookDeliveryPayload,
  WebhookDeliveryResult,
} from '../entities/webhook';

export interface WebhooksRepository {
  getMyWebhooks: () => Promise<ColonyWebhook[]>;
  getColonyWebhooks: (colonyId: string) => Promise<ColonyWebhook[]>;
  createColonyWebhook: (colonyId: string, payload: CreateWebhookInput) => Promise<ColonyWebhook | null>;
  updateColonyWebhook: (
    colonyId: string,
    webhookId: string,
    payload: Partial<ColonyWebhook>,
  ) => Promise<ColonyWebhook | null>;
  regenerateWebhookToken: (colonyId: string, webhookId: string) => Promise<ColonyWebhook | null>;
  deleteColonyWebhook: (colonyId: string, webhookId: string) => Promise<boolean>;
  sendWebhookPayload: (
    webhookUrl: string,
    payload: WebhookDeliveryPayload,
  ) => Promise<WebhookDeliveryResult>;
  sendTestWebhook: (webhookUrl: string, payload: WebhookDeliveryPayload) => Promise<boolean>;
  getAnnouncementChannels: () => Promise<AnnouncementChannelOption[]>;
  getFollowedChannels: (colonyId: string, channelId?: string) => Promise<FollowedChannelItem[]>;
  followChannel: (payload: FollowChannelInput) => Promise<FollowedChannelItem | null>;
  updateFollowedChannel: (
    colonyId: string,
    followId: string,
    payload: UpdateFollowedChannelInput,
  ) => Promise<FollowedChannelItem | null>;
  testFollowedChannel: (colonyId: string, followId: string) => Promise<FollowChannelTestResult>;
  unfollowChannel: (colonyId: string, followId: string) => Promise<boolean>;
}
