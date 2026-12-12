export interface ColonyWebhook {
  id: string;
  colonyId: string;
  colonyName?: string;
  colonyIcon?: string | null;
  channelId: string;
  channelName?: string;
  name: string;
  avatarUrl?: string | null;
  token: string;
  url: string;
  enabled?: boolean;
  deliveryCount?: number;
  lastUsedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface FollowedChannelItem {
  id: string;
  colonyId: string;
  targetChannelId: string;
  targetChannelName?: string;
  sourceChannelId: string;
  sourceChannelName: string;
  sourceColonyId: string;
  sourceColonyName: string;
  enabled?: boolean;
  deliveryCount?: number;
  lastDeliveredAt?: string | null;
  createdAt: string;
}

export interface AnnouncementChannelOption {
  id: string;
  name: string;
  description?: string;
  colonyId: string;
  colonyName: string;
  colonyIcon?: string | null;
  type: string;
  isAnnouncement?: boolean;
}

export interface CreateWebhookInput {
  name: string;
  channelId: string;
  avatarUrl?: string;
}

export interface WebhookDeliveryPayload {
  content?: string;
  username?: string;
  avatar_url?: string;
  embeds?: unknown[];
}

export interface WebhookDeliveryResult {
  ok: boolean;
  error?: string;
}

export interface FollowChannelInput {
  sourceChannelId: string;
  sourceColonyId?: string;
  sourceChannelName?: string;
  sourceColonyName?: string;
  targetColonyId: string;
  targetChannelId: string;
  targetChannelName?: string;
}

export interface UpdateFollowedChannelInput {
  targetChannelId?: string;
  targetChannelName?: string;
  enabled?: boolean;
}

export interface FollowChannelTestResult {
  ok: boolean;
  error?: string;
  follow?: FollowedChannelItem;
}
