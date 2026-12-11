import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { clampUserSettingsWithFamilySafeguards } from '../../../family/data/repositories/family.service';


export interface KvFriendRecord {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  email?: string | null;
  status?: string;
  createdAt?: string;
}

export interface KvFriendRequestRecord {
  id: string;
  senderId: string;
  senderName: string;
  senderUsername: string | null;
  senderAvatar: string | null;
  receiverId: string;
  receiverName: string;
  receiverUsername?: string | null;
  receiverAvatar?: string | null;
  note?: string | null;
  status: string;
  createdAt: string;
}

export interface KvMessageRequestRecord {
  id: string;
  receiverId: string;
  senderId: string;
  senderName: string;
  senderUsername: string | null;
  senderAvatar: string | null;
  initialMessage: string;
  isSpam: boolean;
  mutualServers: number;
  channelId?: string;
  createdAt: string;
}

const KV_FRIEND_REQS_KEY = 'community_friend_requests_v1';

const KV_MSG_REQS_KEY = 'community_message_requests_v1';

const KV_DM_ACCEPTED_KEY = 'community_dm_accepted_channels_v1';

export async function kvGetFriends(userId: string): Promise<KvFriendRecord[]> {
  return (await kvGet<KvFriendRecord[]>(`community_friends_${userId}`, [])) || [];
}

export async function kvAddFriendPair(userA: KvFriendRecord, userB: KvFriendRecord): Promise<void> {
  const listA = await kvGetFriends(userA.id);
  const nextA = [...listA.filter((f) => f.id !== userB.id), { ...userB, status: 'accepted' }];
  await kvSet(`community_friends_${userA.id}`, nextA);

  const listB = await kvGetFriends(userB.id);
  const nextB = [...listB.filter((f) => f.id !== userA.id), { ...userA, status: 'accepted' }];
  await kvSet(`community_friends_${userB.id}`, nextB);
}

export async function kvGetFriendRequests(): Promise<KvFriendRequestRecord[]> {
  return (await kvGet<KvFriendRequestRecord[]>(KV_FRIEND_REQS_KEY, [])) || [];
}

export async function kvSaveFriendRequests(items: KvFriendRequestRecord[]): Promise<void> {
  await kvSet(KV_FRIEND_REQS_KEY, items);
}

export async function kvGetMessageRequests(): Promise<KvMessageRequestRecord[]> {
  return (await kvGet<KvMessageRequestRecord[]>(KV_MSG_REQS_KEY, [])) || [];
}

export async function kvSaveMessageRequests(items: KvMessageRequestRecord[]): Promise<void> {
  await kvSet(KV_MSG_REQS_KEY, items);
}

export async function kvIsDmAccepted(channelId: string): Promise<boolean> {
  const map = (await kvGet<Record<string, boolean>>(KV_DM_ACCEPTED_KEY, {})) || {};
  return Boolean(map[channelId]);
}

export async function kvMarkDmAccepted(channelId: string): Promise<void> {
  const map = (await kvGet<Record<string, boolean>>(KV_DM_ACCEPTED_KEY, {})) || {};
  map[channelId] = true;
  await kvSet(KV_DM_ACCEPTED_KEY, map);
}

// ── RELATIONSHIP & DM HELPERS ──

export function extractDmPeerId(channelId: string, senderId?: string | null): string | null {
  if (!channelId || typeof channelId !== 'string') return null;
  if (!channelId.startsWith('dm-') && !channelId.startsWith('dm_')) return null;

  const sep = channelId.startsWith('dm_') ? '_' : '-';
  const rest = channelId.slice(3);
  if (!rest || rest === senderId) return null;

  if (senderId) {
    if (rest.startsWith(`${senderId}${sep}`)) return rest.slice(senderId.length + 1);
    if (rest.endsWith(`${sep}${senderId}`)) return rest.slice(0, rest.length - senderId.length - 1);
  }
  return rest;
}
